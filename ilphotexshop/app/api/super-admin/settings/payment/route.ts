import { authorizationErrorResponse, requireSuperAdminOnlyUser } from "@/lib/authorization";
import { updatePaymentSystemSettings } from "@/lib/data-access/super-admin-settings";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkSuperAdminProfileMutationLimit } from "@/lib/rate-limit";
import { paymentSystemSettingsSchema } from "@/lib/validation/system-settings";

export async function PATCH(request: Request) {
  try {
    const admin = await requireSuperAdminOnlyUser();
    const limit = await checkSuperAdminProfileMutationLimit(admin.id);
    if (!limit.allowed) {
      return rateLimitResponse(limit, "payment settings update");
    }
    const body = await parseJsonRequest(request, paymentSystemSettingsSchema);
    if (!body.success) return body.response;
    const settings = await updatePaymentSystemSettings(admin.id, body.data);
    return Response.json(
      { settings },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to update payment settings",
        "Payment settings could not be saved",
      )
    );
  }
}
