import { z } from "zod";
import {
  AuthorizationDeniedError,
  getMerchantWorkspacePermissions,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import {
  createMerchantCustomRole,
  isMerchantCustomRoleNameConflict,
} from "@/lib/data-access/merchant-staff";
import { MERCHANT_PERMISSIONS } from "@/lib/merchant-permissions";

const roleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  permissions: z.array(z.enum(MERCHANT_PERMISSIONS)).min(1).max(MERCHANT_PERMISSIONS.length)
    .refine((permissions) => new Set(permissions).size === permissions.length),
}).strict();

export async function POST(request: Request) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const body = await parseJsonRequest(request, roleSchema);
    if (!body.success) return body.response;
    const permissions = await getMerchantWorkspacePermissions(actor.id);
    if (!permissions) throw new AuthorizationDeniedError();
    const role = await createMerchantCustomRole(actor.id, {
      ...body.data,
      grantablePermissions: permissions.permissions,
      isOwner: permissions.isOwner,
    });
    return Response.json(role, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (isMerchantCustomRoleNameConflict(error)) {
      return Response.json({ error: "A custom role with that name already exists." }, { status: 409 });
    }
    return apiErrorResponse(error, "Failed to create merchant custom role", "Custom role could not be created");
  }
}
