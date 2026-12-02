import { z } from "zod";
import {
  AuthorizationDeniedError,
  getMerchantWorkspacePermissions,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { upsertMerchantStaffAssignment } from "@/lib/data-access/merchant-staff";

const staffSchema = z
  .object({
    userId: z.string().trim().min(1).max(100),
    role: z.enum([
      "owner",
      "manager",
      "operations",
      "support",
      "finance",
      "shop_manager",
      "product_manager",
      "sales_manager",
      "accountant",
      "order_manager",
      "inventory_manager",
      "customer_support",
    ]),
    canManageProducts: z.boolean(),
    canManageOrders: z.boolean(),
    canManageStaff: z.boolean(),
    canManageFinancialProfile: z.boolean(),
    customRoleId: z.string().trim().min(1).max(100).nullable().optional(),
  })
  .strict()
  .refine(
    (assignment) => assignment.role !== "owner" || assignment.canManageStaff,
    { path: ["canManageStaff"], message: "Owner staff must retain staff management permission." },
  );

export async function POST(request: Request) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const body = await parseJsonRequest(request, staffSchema);
    if (!body.success) return body.response;
    const permissions = await getMerchantWorkspacePermissions(actor.id);
    if (!permissions) throw new AuthorizationDeniedError();
    const staff = await upsertMerchantStaffAssignment(actor.id, {
      ...body.data,
      grantablePermissions: permissions.permissions,
      isOwner: permissions.isOwner,
    });
    return Response.json(staff, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to save merchant staff",
      "Staff assignment could not be saved",
    );
  }
}
