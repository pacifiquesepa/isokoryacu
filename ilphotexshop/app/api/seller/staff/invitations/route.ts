import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  assertGrantableMerchantPermissions,
  AuthorizationDeniedError,
  getMerchantWorkspacePermissions,
  requireMerchantWorkspacePermission,
  requireMerchantWorkspaceUser,
} from "@/lib/authorization";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { checkStaffInvitationWriteLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import {
  expandMerchantPermissions,
  isMerchantPermission,
  legacyMerchantPermissions,
  legacyPermissionFlags,
} from "@/lib/merchant-permissions";
import {
  getMerchantStaffInvitationPath,
  sendMerchantStaffInvitationEmail,
} from "@/lib/notifications/merchant-staff-invitation-email";

const inviteSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    merchantRole: z.enum([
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
    (invitation) => invitation.merchantRole !== "owner" || invitation.canManageStaff,
    { path: ["canManageStaff"], message: "Owner staff must retain staff management permission." },
  );

export async function GET() {
  try {
    const merchant = await requireMerchantWorkspaceUser("staff.manage");
    const invitations = await prisma.staffInvitation.findMany({
      where: { merchantId: merchant.id, status: "pending" },
      select: { id: true, name: true, email: true, merchantRole: true, customRole: { select: { name: true } }, expiresAt: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
    return Response.json({ invitations });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load staff invitations", "Staff invitations could not be loaded");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const limit = await checkStaffInvitationWriteLimit(actor.id);
    if (!limit.allowed) return rateLimitResponse(limit, "merchant staff invitation");
    const merchant = await requireMerchantWorkspaceUser("staff.manage");
    const workspacePermissions = await getMerchantWorkspacePermissions(actor.id);
    if (!workspacePermissions) throw new AuthorizationDeniedError();
    const body = await parseJsonRequest(request, inviteSchema);
    if (!body.success) return body.response;
    const email = body.data.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
      return Response.json({ error: "A user account already exists for this email" }, { status: 409 });
    }
    if (await prisma.staffInvitation.findFirst({
      where: { merchantId: merchant.id, email, status: "pending" },
      select: { id: true },
    })) {
      return Response.json({ error: "A pending invitation already exists for this email" }, { status: 409 });
    }
    const customRole = body.data.customRoleId
      ? await prisma.merchantCustomRole.findFirst({
          where: { id: body.data.customRoleId, merchantId: merchant.id },
          select: { id: true, name: true, permissions: true },
        })
      : null;
    if (body.data.customRoleId && !customRole) {
      return Response.json({ error: "Choose a custom role belonging to this shop" }, { status: 400 });
    }
    const assignedPermissions = customRole
      ? expandMerchantPermissions(customRole.permissions.filter(isMerchantPermission))
      : legacyMerchantPermissions({
          canManageProducts: body.data.canManageProducts,
          canManageOrders: body.data.canManageOrders,
          canManageStaff: body.data.canManageStaff,
          canManageFinancialProfile: body.data.canManageFinancialProfile,
        }, body.data.merchantRole);
    if (!workspacePermissions.isOwner && body.data.merchantRole === "owner") {
      throw new AuthorizationDeniedError();
    }
    if (!workspacePermissions.isOwner) {
      assertGrantableMerchantPermissions(assignedPermissions, workspacePermissions.permissions);
    }
    const permissions = legacyPermissionFlags(assignedPermissions);
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const invitation = await prisma.$transaction(async (transaction) => {
      const created = await transaction.staffInvitation.create({
        data: {
          merchantId: merchant.id,
          name: body.data.name,
          email,
          role: "customer",
          merchantRole: customRole ? "support" : body.data.merchantRole,
          customRoleId: customRole?.id ?? null,
          ...permissions,
          status: "pending",
          tokenHash,
          invitedById: actor.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      await transaction.merchantActivityAudit.create({
        data: {
          merchantId: merchant.id,
          actorId: actor.id,
          entityType: "staff",
          entityId: created.id,
          entityLabel: email,
          action: "staff_invitation_created",
          details: { role: customRole?.name ?? body.data.merchantRole },
        },
      });
      return created;
    });
    const acceptUrl = getMerchantStaffInvitationPath(token);
    try {
      await sendMerchantStaffInvitationEmail({
        email,
        name: body.data.name,
        merchantName: merchant.name,
        role: customRole ? "support" : body.data.merchantRole,
        roleLabel: customRole?.name,
        token,
        expiresAt: invitation.expiresAt,
      });
    } catch (error) {
      console.error("Merchant staff invitation was created but email delivery failed", error);
      return Response.json(
        {
          id: invitation.id,
          emailSent: false,
          acceptUrl,
          expiresAt: invitation.expiresAt,
          error: "Invitation created, but its email could not be delivered. Share the secure link manually or resend it.",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      { id: invitation.id, emailSent: true, expiresAt: invitation.expiresAt },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error, "Failed to create merchant staff invitation", "Staff invitation could not be created");
  }
}
