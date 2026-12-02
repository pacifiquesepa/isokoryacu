import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import {
  clearCustomerEmailVerificationCode,
  getCustomerProfile,
  saveCustomerEmailVerificationCode,
  verifyCustomerEmail,
} from "@/lib/data-access/customer-profile";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkCustomerProfileMutationLimit } from "@/lib/rate-limit";
import {
  createEmailOtp,
  hashEmailOtp,
  sendEmailOtp,
} from "@/lib/security-email-otp";

const verificationActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send") }),
  z.object({
    action: z.literal("verify"),
    code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  }),
]);

export async function POST(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const limit = await checkCustomerProfileMutationLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "customer profile");

    const body = await parseJsonRequest(request, verificationActionSchema);
    if (!body.success) return body.response;

    if (body.data.action === "verify") {
      const verified = await verifyCustomerEmail(
        customer,
        hashEmailOtp(body.data.code),
      );
      if (!verified) {
        return Response.json(
          { error: "The code is incorrect or has expired. Request a new code." },
          { status: 400, headers: { "Cache-Control": "no-store" } },
        );
      }
      return Response.json(
        { verified: true },
        {
          headers: {
            "Cache-Control": "no-store",
            "X-RateLimit-Remaining": String(limit.remaining),
          },
        },
      );
    }

    const profile = await getCustomerProfile(customer);
    if (!profile) {
      return Response.json(
        { error: "Customer account is no longer available" },
        { status: 409 },
      );
    }
    if (profile.emailVerifiedAt) {
      return Response.json(
        { verified: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const { code, hash } = createEmailOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const saved = await saveCustomerEmailVerificationCode(
      customer,
      hash,
      expiresAt,
    );
    if (!saved) {
      return Response.json(
        { error: "Customer account is no longer available" },
        { status: 409 },
      );
    }

    try {
      await sendEmailOtp(profile.email, code);
    } catch (error) {
      await clearCustomerEmailVerificationCode(customer, hash);
      throw error;
    }

    return Response.json(
      { sent: true },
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
      "Failed to verify customer email",
      "Email verification could not be completed",
    );
  }
}
