import "server-only";

import { Prisma, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type UserAuthRecord = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  archivedAt: Date | null;
  isSuspended: boolean;
  isAnonymized: boolean;
  twoFactorEnabled: boolean;
  twoFactorSecret: string | null;
  emailTwoFactorEnabled: boolean;
  emailTwoFactorPendingCodeHash: string | null;
  emailTwoFactorPendingExpiresAt: Date | null;
};

export async function findUserForCredentials(email: string) {
  const rows = await prisma.$queryRaw<
    (UserAuthRecord & { passwordHash: string })[]
  >(
    Prisma.sql`
      SELECT "id", "email", "name", "passwordHash", "role", "isActive", "archivedAt", "isSuspended", "isAnonymized", "twoFactorEnabled", "twoFactorSecret", "emailTwoFactorEnabled", "emailTwoFactorPendingCodeHash", "emailTwoFactorPendingExpiresAt"
      FROM "User"
      WHERE "email" = ${email}
      LIMIT 1
    `,
  );
  return rows[0] ?? null;
}

export async function getUserSessionAuthState(id: string) {
  const rows = await prisma.$queryRaw<
    (Pick<
      UserAuthRecord,
      | "id"
      | "email"
      | "name"
      | "role"
      | "isActive"
      | "archivedAt"
      | "isSuspended"
      | "isAnonymized"
    > & { passwordHash: string })[]
  >(
    Prisma.sql`
      SELECT "id", "email", "name", "passwordHash", "role", "isActive", "archivedAt", "isSuspended", "isAnonymized"
      FROM "User"
      WHERE "id" = ${id}
      LIMIT 1
    `,
  );
  const user = rows[0];
  if (
    !user ||
    !user.isActive ||
    user.archivedAt ||
    user.isSuspended ||
    user.isAnonymized
  ) return null;
  return user;
}

export async function createCustomerAccount(input: {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
}) {
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash: input.passwordHash,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });
}

export async function recordSuccessfulUserLogin(id: string) {
  await prisma.user.updateMany({
    where: { id, isActive: true, archivedAt: null, isAnonymized: false },
    data: { lastLoginAt: new Date() },
  });
}
