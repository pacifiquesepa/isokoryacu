import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { z } from "zod";
import { registrationPasswordSchema } from "@/lib/validation/auth";
import { checkStaffInvitationAcceptLimit, getClientIp } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";

const acceptSchema = z.object({
  token: z.string().trim().min(32).max(128),
  password: registrationPasswordSchema,
}).strict();

export async function POST(request: Request) {
  const ipAddress = getClientIp(
    request.headers.get("x-real-ip") ?? undefined,
    request.headers.get("x-forwarded-for") ?? undefined,
  );
  const limit = await checkStaffInvitationAcceptLimit(ipAddress);
  if (!limit.allowed) return rateLimitResponse(limit, "staff invitation acceptance");
  const body = await parseJsonRequest(request, acceptSchema);
  if (!body.success) return body.response;

  const tokenHash = createHash("sha256").update(body.data.token).digest("hex");
  const invitation = await prisma.staffInvitation.findUnique({
    where: { tokenHash },
  });
  if (
    !invitation ||
    invitation.status !== "pending" ||
    invitation.expiresAt.getTime() <= Date.now()
  ) {
    return Response.json({ error: "Invitation is invalid or expired" }, { status: 400 });
  }
  const existing = await prisma.user.findUnique({
    where: { email: invitation.email },
    select: { id: true },
  });
  if (existing) {
    return Response.json({ error: "A user account already exists for this email" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(body.data.password, 12);
  const user = await prisma.$transaction(async (transaction) => {
    if (invitation.customRoleId && invitation.merchantId) {
      const customRole = await transaction.merchantCustomRole.findFirst({
        where: {
          id: invitation.customRoleId,
          merchantId: invitation.merchantId,
        },
        select: { id: true },
      });
      if (!customRole) throw new Error("The invitation custom role is invalid for this merchant.");
    }
    const claimed = await transaction.staffInvitation.updateMany({
      where: {
        id: invitation.id,
        tokenHash,
        status: "pending",
        expiresAt: { gt: new Date() },
      },
      data: { status: "accepted", acceptedAt: new Date() },
    });
    if (claimed.count !== 1) return null;
    const created = await transaction.user.create({
      data: {
        name: invitation.name,
        email: invitation.email,
        passwordHash,
        role: invitation.merchantId ? "customer" : "admin",
        isActive: true,
      },
      select: { id: true, name: true, email: true, role: true },
    });
    if (invitation.merchantId && invitation.merchantRole) {
      await transaction.merchantStaff.create({
        data: {
          merchantId: invitation.merchantId,
          userId: created.id,
          role: invitation.merchantRole,
          status: "active",
          canManageProducts: invitation.canManageProducts,
          canManageOrders: invitation.canManageOrders,
          canManageStaff: invitation.canManageStaff,
          canManageFinancialProfile: invitation.canManageFinancialProfile,
          customRoleId: invitation.customRoleId,
        },
      });
    }
    await transaction.staffInvitation.update({
      where: { id: invitation.id },
      data: { acceptedById: created.id },
    });
    await transaction.merchantActivityAudit.create({
      data: {
        merchantId: invitation.merchantId,
        actorId: created.id,
        entityType: "staff",
        entityId: invitation.id,
        entityLabel: invitation.email,
        action: "staff_invitation_accepted",
        details: { role: invitation.merchantRole },
      },
    });
    return created;
  });

  if (!user) {
    return Response.json({ error: "Invitation is invalid or expired" }, { status: 400 });
  }

  return Response.json(
    { id: user.id, email: user.email, role: user.role },
    { headers: { "Cache-Control": "no-store" } },
  );
}
