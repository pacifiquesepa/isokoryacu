import { prisma } from "@/lib/prisma";
import {
  authorizationErrorResponse,
  requireAuthenticatedUser,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkSecurityAccountMutationLimit } from "@/lib/rate-limit";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  createTotpSecret,
  verifyTotp,
} from "@/lib/security-totp";
import { revokeUserSecuritySessions } from "@/lib/data-access/super-admin-security";
import { twoFactorActionSchema } from "@/lib/validation/security";
import bcrypt from "bcryptjs";
import {
  createEmailOtp,
  hashEmailOtp,
  sendEmailOtp,
} from "@/lib/security-email-otp";
import {
  createAuditChanges,
  findMerchantWorkspaceId,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";

async function recordTwoFactorActivity(
  transaction: Parameters<typeof recordMerchantActivityAudit>[0],
  userId: string,
  action: string,
  changedFields: string[],
  before?: object,
  after?: object,
) {
  await recordMerchantActivityAudit(transaction, {
    merchantId: await findMerchantWorkspaceId(transaction, userId),
    actorId: userId,
    entityType: "security",
    entityId: userId,
    entityLabel: "Two-factor authentication",
    action,
    details: {
      changedFields,
      ...(before && after
        ? { changes: createAuditChanges(before, after, changedFields) }
        : {}),
    },
  });
}

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        twoFactorEnabled: true,
        emailTwoFactorEnabled: true,
      },
    });
    return Response.json(
      {
        enabled:
          Boolean(account?.twoFactorEnabled) ||
          Boolean(account?.emailTwoFactorEnabled),
        authenticator: account?.twoFactorEnabled ?? false,
        email: account?.emailTwoFactorEnabled ?? false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return authorizationErrorResponse(error) ?? apiErrorResponse(
      error,
      "Failed to read two-factor status",
      "Security status could not be loaded",
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const limit = await checkSecurityAccountMutationLimit(user.id);
    if (!limit.allowed) return rateLimitResponse(limit, "two-factor update");

    const body = await parseJsonRequest(request, twoFactorActionSchema);
    if (!body.success) return body.response;

    if (body.data.action === "setup") {
      const secret = createTotpSecret();
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: user.id },
          data: { twoFactorPendingSecret: encryptTotpSecret(secret) },
        });
        await recordTwoFactorActivity(
          transaction,
          user.id,
          "two_factor_setup_started",
          ["authenticator"],
          { authenticator: "not configured" },
          { authenticator: "setup pending" },
        );
      });
      const label = encodeURIComponent(`ILPhotoX Shop:${user.email}`);
      const issuer = encodeURIComponent("ILPhotoX Shop");
      return Response.json(
        {
          secret,
          otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        passwordHash: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
        twoFactorPendingSecret: true,
        emailTwoFactorEnabled: true,
        emailTwoFactorPendingCodeHash: true,
        emailTwoFactorPendingExpiresAt: true,
      },
    });
    if (!account) return Response.json({ error: "Account not found" }, { status: 404 });

    if (body.data.action === "configure") {
      const configuration = body.data;
      if (!(await bcrypt.compare(configuration.password, account.passwordHash))) {
        return Response.json({ error: "Password is incorrect" }, { status: 422 });
      }
      if (configuration.authenticator && !account.twoFactorSecret) {
        return Response.json(
          { error: "Scan and verify the authenticator QR code first" },
          { status: 409 },
        );
      }
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: user.id },
          data: {
            emailTwoFactorEnabled: configuration.email,
            ...(configuration.authenticator
              ? {}
              : { twoFactorEnabled: false, twoFactorSecret: null, twoFactorPendingSecret: null }),
            ...(!configuration.email
              ? { emailTwoFactorPendingCodeHash: null, emailTwoFactorPendingExpiresAt: null }
              : {}),
          },
        });
        await recordTwoFactorActivity(
          transaction,
          user.id,
          "two_factor_configured",
          ["authenticator", "email"],
          {
            authenticator: account.twoFactorEnabled,
            email: account.emailTwoFactorEnabled,
          },
          {
            authenticator: configuration.authenticator,
            email: configuration.email,
          },
        );
      });
      await revokeUserSecuritySessions(user.id);
      return Response.json({
        enabled: configuration.authenticator || configuration.email,
        authenticator: configuration.authenticator,
        email: configuration.email,
        sessionsRevoked: true,
      });
    }

    if (body.data.action === "send_email_otp") {
      const otp = createEmailOtp();
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: user.id },
          data: {
            emailTwoFactorPendingCodeHash: otp.hash,
            emailTwoFactorPendingExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
          },
        });
        await recordTwoFactorActivity(
          transaction,
          user.id,
          "email_two_factor_code_requested",
          ["email"],
          { email: account.emailTwoFactorEnabled ? "enabled" : "disabled" },
          { email: "verification requested" },
        );
      });
      await sendEmailOtp(user.email, otp.code);
      return Response.json({ sent: true });
    }

    if (body.data.action === "verify_email_otp") {
      if (
        !account.emailTwoFactorPendingCodeHash ||
        !account.emailTwoFactorPendingExpiresAt ||
        account.emailTwoFactorPendingExpiresAt.getTime() <= Date.now() ||
        hashEmailOtp(body.data.code) !== account.emailTwoFactorPendingCodeHash
      ) {
        return Response.json({ error: "Email verification code is invalid or expired" }, { status: 422 });
      }
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: user.id },
          data: {
            emailTwoFactorEnabled: true,
            emailTwoFactorPendingCodeHash: null,
            emailTwoFactorPendingExpiresAt: null,
          },
        });
        await recordTwoFactorActivity(
          transaction,
          user.id,
          "email_two_factor_enabled",
          ["email"],
          { email: account.emailTwoFactorEnabled },
          { email: true },
        );
      });
      return Response.json({ verified: true });
    }

    if (body.data.action === "enable") {
      if (!account.twoFactorPendingSecret) {
        return Response.json({ error: "Start two-factor setup first" }, { status: 409 });
      }
      const secret = decryptTotpSecret(account.twoFactorPendingSecret);
      if (!verifyTotp(secret, body.data.code)) {
        return Response.json({ error: "Authenticator code is invalid" }, { status: 422 });
      }
      await prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: { id: user.id },
          data: {
            twoFactorEnabled: true,
            twoFactorSecret: account.twoFactorPendingSecret,
            twoFactorPendingSecret: null,
          },
        });
        await recordTwoFactorActivity(
          transaction,
          user.id,
          "authenticator_two_factor_enabled",
          ["authenticator"],
          { authenticator: account.twoFactorEnabled },
          { authenticator: true },
        );
      });
      return Response.json({ enabled: true });
    }

    if (
      !account.twoFactorEnabled ||
      !account.twoFactorSecret ||
      !(await bcrypt.compare(body.data.password, account.passwordHash)) ||
      !verifyTotp(decryptTotpSecret(account.twoFactorSecret), body.data.code)
    ) {
      return Response.json({ error: "Password or authenticator code is invalid" }, { status: 422 });
    }
    await prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: user.id },
        data: {
          twoFactorEnabled: false,
          twoFactorSecret: null,
          twoFactorPendingSecret: null,
        },
      });
      await recordTwoFactorActivity(
        transaction,
        user.id,
        "authenticator_two_factor_disabled",
        ["authenticator"],
        { authenticator: account.twoFactorEnabled },
        { authenticator: false },
      );
    });
    await revokeUserSecuritySessions(user.id);
    return Response.json({ enabled: false, sessionsRevoked: true });
  } catch (error) {
    return authorizationErrorResponse(error) ?? apiErrorResponse(
      error,
      "Failed to update two-factor authentication",
      "Two-factor settings could not be updated",
    );
  }
}
