import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { checkStaffInvitationWriteLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireMerchantWorkspacePermission("staff.manage");
    const limit = await checkStaffInvitationWriteLimit(actor.id);
    if (!limit.allowed) return rateLimitResponse(limit, "merchant staff invitation cancellation");
    const merchant = await requireMerchantPageUser();
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid invitation ID" }, { status: 400 });
    }
    const result = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.staffInvitation.updateMany({
        where: { id: parsedId.data, merchantId: merchant.id, status: "pending" },
        data: { status: "cancelled", cancelledAt: new Date() },
      });
      if (updated.count === 1) {
        await transaction.merchantActivityAudit.create({
          data: {
            merchantId: merchant.id,
            actorId: actor.id,
            entityType: "staff",
            entityId: parsedId.data,
            entityLabel: "Merchant staff invitation",
            action: "staff_invitation_cancelled",
            details: { changedFields: ["status"], changes: { status: { from: "pending", to: "cancelled" } } },
          },
        });
      }
      return updated;
    });
    if (result.count !== 1) {
      return Response.json({ error: "Invitation not found" }, { status: 404 });
    }
    return Response.json({ cancelled: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to cancel staff invitation", "Staff invitation could not be cancelled");
  }
}
