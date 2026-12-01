import {
  authorizationErrorResponse,
  requireUserRole,
} from "@/lib/authorization";
import {
  getOwnMerchantKycApplication,
  MerchantKycAlreadyExistsError,
  submitMerchantKyc,
} from "@/lib/data-access/merchant-kyc";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import {
  maxMerchantKycDocumentBytes,
  readMerchantKycDocument,
} from "@/lib/http/merchant-kyc-document";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkMerchantKycSubmitLimit } from "@/lib/rate-limit";
import { merchantKycSubmissionSchema } from "@/lib/validation/merchant-kyc";
import { getStorageSystemSettings } from "@/lib/data-access/super-admin-settings";
import { getMarketplaceSystemSettings } from "@/lib/data-access/super-admin-settings";

const maxFormBytes = maxMerchantKycDocumentBytes * 2 + 64 * 1024;

type FormDataResult =
  | { ok: true; form: FormData }
  | { ok: false; status: 400 | 413; error: string };

async function readBoundedFormData(request: Request): Promise<FormDataResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxFormBytes) {
    return { ok: false, status: 413, error: "Application files are too large" };
  }
  const contentType = request.headers.get("content-type");
  if (!contentType?.toLowerCase().startsWith("multipart/form-data;")) {
    return { ok: false, status: 400, error: "Invalid multipart form data" };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: false, status: 400, error: "Invalid multipart form data" };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let tooLarge = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxFormBytes) {
        tooLarge = true;
        break;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (tooLarge) {
    return { ok: false, status: 413, error: "Application files are too large" };
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const form = await new Request(request.url, {
      method: "POST",
      headers: { "content-type": contentType },
      body,
    }).formData();
    return { ok: true, form };
  } catch {
    return { ok: false, status: 400, error: "Invalid multipart form data" };
  }
}

export async function GET() {
  try {
    const user = await requireUserRole(["customer", "seller"]);
    const result = await getOwnMerchantKycApplication(user.id);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const authorizationResponse = authorizationErrorResponse(error);
    if (authorizationResponse) return authorizationResponse;
    return apiErrorResponse(
      error,
      "Failed to read merchant application",
      "Merchant application could not be loaded",
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUserRole(["customer", "seller"]);
    const marketplace = await getMarketplaceSystemSettings();
    if (!marketplace.merchantRegistrationEnabled) {
      return Response.json(
        { error: "Merchant registration is currently disabled" },
        { status: 403 },
      );
    }
    const limit = await checkMerchantKycSubmitLimit(user.id);
    if (!limit.allowed) return rateLimitResponse(limit, "merchant KYC submission");

    const formResult = await readBoundedFormData(request);
    if (!formResult.ok) {
      return Response.json(
        { error: formResult.error },
        { status: formResult.status },
      );
    }
    const { form } = formResult;
    const input = merchantKycSubmissionSchema.safeParse({
      ownerFullName: form.get("ownerFullName"),
      businessName: form.get("businessName"),
      businessAddress: form.get("businessAddress"),
      taxId: form.get("taxId") ?? undefined,
    });
    if (!input.success) {
      return Response.json(
        { error: "Business name, address, or TIN is invalid" },
        { status: 400 },
      );
    }

    const registration = await readMerchantKycDocument(
      form.get("registrationDocument"),
      "Business registration",
      true,
      (await getStorageSystemSettings()).maxKycDocumentMb,
    );
    if (!registration.ok) {
      return Response.json({ error: registration.error }, { status: 400 });
    }
    const identity = await readMerchantKycDocument(
      form.get("identityDocument"),
      "Owner identity",
      true,
      (await getStorageSystemSettings()).maxKycDocumentMb,
    );
    if (!identity.ok) {
      return Response.json({ error: identity.error }, { status: 400 });
    }

    const result = await submitMerchantKyc(
      user.id,
      input.data,
      registration.document,
      identity.document,
    );
    return Response.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof MerchantKycAlreadyExistsError) {
      return Response.json(
        { error: "An application for this account already exists" },
        { status: 409 },
      );
    }
    const authorizationResponse = authorizationErrorResponse(error);
    if (authorizationResponse) return authorizationResponse;
    return apiErrorResponse(
      error,
      "Failed to submit merchant application",
      "Merchant application could not be submitted",
    );
  }
}
