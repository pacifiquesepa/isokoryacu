import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkStaffInvitationWriteLimit } from "@/lib/rate-limit";
import { getMerchantStaffInvitationPath, sendMerchantStaffInvitationEmail } from "@/lib/notifications/merchant-staff-invitation-email";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const limit = await checkStaffInvitationWriteLimit(actor.id);
    if (!limit.allowed) return rateLimitResponse(limit, "merchant staff invitation resend");
    const merchant = await requireMerchantPageUser();
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid invitation ID" }, { status: 400 });
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await prisma.$transaction(async (transaction) => {
      const current = await transaction.staffInvitation.findFirst({
        where: {
          id: parsedId.data,
          merchantId: merchant.id,
          status: { in: ["pending", "expired"] },
        },
        select: {
          id: true,
          email: true,
          name: true,
          merchantRole: true,
          customRole: { select: { name: true } },
          tokenHash: true,
        },
      });
      if (!current?.merchantRole) return null;
      const updated = await transaction.staffInvitation.updateMany({
        where: {
          id: current.id,
          merchantId: merchant.id,
          tokenHash: current.tokenHash,
          status: { in: ["pending", "expired"] },
        },
        data: { tokenHash, expiresAt, status: "pending" },
      });
      if (updated.count !== 1) return null;
      await transaction.merchantActivityAudit.create({
        data: {
          merchantId: merchant.id,
          actorId: actor.id,
          entityType: "staff",
          entityId: current.id,
          entityLabel: current.email,
          action: "staff_invitation_resent",
          details: { changedFields: ["tokenHash", "expiresAt", "status"] },
        },
      });
      return current;
    });
    if (!invitation) {
      return Response.json({ error: "Pending invitation not found" }, { status: 404 });
    }

    const acceptUrl = getMerchantStaffInvitationPath(token);
    try {
      await sendMerchantStaffInvitationEmail({
        email: invitation.email,
        name: invitation.name,
        merchantName: merchant.name,
        role: invitation.merchantRole!,
        roleLabel: invitation.customRole?.name,
        token,
        expiresAt,
      });
    } catch (error) {
      console.error("Merchant staff invitation resend email delivery failed", error);
      return Response.json(
        {
          emailSent: false,
          acceptUrl,
          expiresAt,
          error: "The invitation was renewed, but its email could not be delivered. Share the secure link manually.",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      { emailSent: true, expiresAt },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to resend merchant staff invitation",
      "Staff invitation could not be resent",
    );
  }
}
