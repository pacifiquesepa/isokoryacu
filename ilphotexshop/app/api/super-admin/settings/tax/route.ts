import { authorizationErrorResponse, requireSuperAdminOnlyUser } from "@/lib/authorization";
import { updateTaxSystemSettings } from "@/lib/data-access/super-admin-settings";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkSuperAdminProfileMutationLimit } from "@/lib/rate-limit";
import { taxSystemSettingsSchema } from "@/lib/validation/system-settings";

export async function PATCH(request: Request) {
  try {
    const admin = await requireSuperAdminOnlyUser();
    const limit = await checkSuperAdminProfileMutationLimit(admin.id);
    if (!limit.allowed) {
      return rateLimitResponse(limit, "tax settings update");
    }
    const body = await parseJsonRequest(request, taxSystemSettingsSchema);
    if (!body.success) return body.response;
    const settings = await updateTaxSystemSettings(admin.id, body.data);
    return Response.json(
      { settings },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to update tax settings",
        "Tax settings could not be saved",
      )
    );
  }
}
