import { authorizationErrorResponse, requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { superAdminPreferencesSchema } from "@/lib/validation/super-admin-preferences";
import { updateSuperAdminPreferences } from "@/lib/data-access/super-admin-preferences";

export async function PATCH(request: Request) {
  try {
    const admin = await requireUserRole("super_admin");
    const body = await parseJsonRequest(request, superAdminPreferencesSchema);
    if (!body.success) return body.response;
    const preference = await updateSuperAdminPreferences(admin.id, body.data);
    return Response.json(
      { preference },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to update notification preferences",
        "Notification preferences could not be saved",
      )
    );
  }
}
