import "server-only";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { decryptTotpSecret, verifyTotp } from "@/lib/security-totp";

export class SensitiveActionReauthenticationError extends Error {
  constructor(message = "Re-authentication is required") {
    super(message);
    this.name = "SensitiveActionReauthenticationError";
  }
}

export async function verifySensitiveActionReauthentication(
  userId: string,
  password: string,
  totpCode?: string,
) {
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      passwordHash: true,
      isActive: true,
      archivedAt: true,
      isSuspended: true,
      isAnonymized: true,
      twoFactorEnabled: true,
      twoFactorSecret: true,
    },
  });
  if (
    !account ||
    !account.isActive ||
    account.archivedAt ||
    account.isSuspended ||
    account.isAnonymized
  ) {
    throw new SensitiveActionReauthenticationError(
      "Your account is not authorized for this action",
    );
  }
  if (!(await bcrypt.compare(password, account.passwordHash))) {
    throw new SensitiveActionReauthenticationError(
      "Your password is incorrect",
    );
  }
  if (account.twoFactorEnabled) {
    if (
      !account.twoFactorSecret ||
      !totpCode ||
      !verifyTotp(decryptTotpSecret(account.twoFactorSecret), totpCode)
    ) {
      throw new SensitiveActionReauthenticationError(
        "A valid authenticator code is required",
      );
    }
  }
}
