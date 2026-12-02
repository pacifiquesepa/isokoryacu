import { requireSuperAdminOnlyUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { authorizationErrorResponse } from "@/lib/authorization";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkSuperAdminProfileMutationLimit } from "@/lib/rate-limit";
import { updateGeneralSystemSettings } from "@/lib/data-access/super-admin-settings";
import { generalSystemSettingsSchema } from "@/lib/validation/system-settings";

export async function PATCH(request: Request) {
  try {
    const admin = await requireSuperAdminOnlyUser();
    const limit = await checkSuperAdminProfileMutationLimit(admin.id);
    if (!limit.allowed) {
      return rateLimitResponse(limit, "general system settings update");
    }
    const body = await parseJsonRequest(request, generalSystemSettingsSchema);
    if (!body.success) return body.response;

    const settings = await updateGeneralSystemSettings(admin.id, body.data);
    return Response.json(
      { settings },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to update general system settings",
        "General system settings could not be saved",
      )
    );
  }
}
