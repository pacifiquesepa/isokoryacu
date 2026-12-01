import { z } from "zod";
import {
  AuthorizationDeniedError,
  getMerchantWorkspacePermissions,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import {
  deleteMerchantCustomRole,
  isMerchantCustomRoleNameConflict,
  MerchantCustomRoleInUseError,
  updateMerchantCustomRole,
} from "@/lib/data-access/merchant-staff";
import { MERCHANT_PERMISSIONS } from "@/lib/merchant-permissions";

const roleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  permissions: z.array(z.enum(MERCHANT_PERMISSIONS)).min(1).max(MERCHANT_PERMISSIONS.length)
    .refine((permissions) => new Set(permissions).size === permissions.length),
}).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid role ID" }, { status: 400 });
    const body = await parseJsonRequest(request, roleSchema);
    if (!body.success) return body.response;
    const permissions = await getMerchantWorkspacePermissions(actor.id);
    if (!permissions) throw new AuthorizationDeniedError();
    const role = await updateMerchantCustomRole(actor.id, parsedId.data, {
      ...body.data,
      grantablePermissions: permissions.permissions,
      isOwner: permissions.isOwner,
    });
    return Response.json(role, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (isMerchantCustomRoleNameConflict(error)) {
      return Response.json({ error: "A custom role with that name already exists." }, { status: 409 });
    }
    return apiErrorResponse(error, "Failed to update merchant custom role", "Custom role could not be updated");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid role ID" }, { status: 400 });
    await deleteMerchantCustomRole(actor.id, parsedId.data);
    return Response.json({ id: parsedId.data, deleted: true });
  } catch (error) {
    if (error instanceof MerchantCustomRoleInUseError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    return apiErrorResponse(error, "Failed to delete merchant custom role", "Custom role could not be deleted");
  }
}
