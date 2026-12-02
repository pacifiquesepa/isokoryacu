import { requireUserRole } from "@/lib/authorization";
import {
  deleteCustomerProfilePhoto,
  getCustomerProfilePhoto,
  updateCustomerProfilePhoto,
} from "@/lib/data-access/customer-profile";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import {
  readProductFormData,
  readProductImageUpload,
} from "@/lib/http/product-image-upload";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkCustomerProfileMutationLimit } from "@/lib/rate-limit";

const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function GET() {
  try {
    const customer = await requireUserRole("customer");
    const photo = await getCustomerProfilePhoto(customer);
    if (
      !photo?.profileImageData ||
      !photo.profileImageMime ||
      !allowedImageTypes.has(photo.profileImageMime)
    ) {
      return Response.json({ error: "Profile photo not found" }, { status: 404 });
    }

    return new Response(new Uint8Array(photo.profileImageData), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": photo.profileImageMime,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to load customer profile photo",
      "Profile photo could not be loaded",
    );
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const limit = await checkCustomerProfileMutationLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "customer profile");

    const parsedForm = await readProductFormData(request);
    if (!parsedForm.ok) {
      return Response.json(
        { error: parsedForm.error },
        { status: parsedForm.status },
      );
    }

    const result = await readProductImageUpload(
      parsedForm.form.get("photo"),
      true,
      5,
    );
    if (!result.ok) {
      return Response.json({ error: result.error }, { status: 400 });
    }
    const saved = await updateCustomerProfilePhoto(
      customer,
      result.image.imageData,
      result.image.mimeType,
    );
    if (!saved) {
      return Response.json(
        { error: "Customer account is no longer available" },
        { status: 409 },
      );
    }

    return Response.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-RateLimit-Remaining": String(limit.remaining),
        },
      },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to update customer profile photo",
      "Profile photo could not be updated",
    );
  }
}

export async function DELETE() {
  try {
    const customer = await requireUserRole("customer");
    const limit = await checkCustomerProfileMutationLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "customer profile");

    const deleted = await deleteCustomerProfilePhoto(customer);
    if (!deleted) {
      return Response.json(
        { error: "Customer account is no longer available" },
        { status: 409 },
      );
    }
    return Response.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-RateLimit-Remaining": String(limit.remaining),
        },
      },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to delete customer profile photo",
      "Profile photo could not be removed",
    );
  }
}
