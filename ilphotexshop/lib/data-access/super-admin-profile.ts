import "server-only";

import { Prisma } from "@prisma/client";
import type { User } from "@prisma/client";
import {
  AuthorizationDeniedError,
  hasAdminConsoleAccess,
  requireSuperAdminPageUser,
} from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

type SuperAdminActor = Pick<User, "id" | "role">;

export async function getSuperAdminProfile() {
  const actor = await requireSuperAdminPageUser("/super-admin/account");
  return prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      role: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
    },
  });
}

export async function updateSuperAdminProfile(
  actor: SuperAdminActor,
  input: { name: string; phone: string | null },
) {
  if (!hasAdminConsoleAccess(actor.role)) {
    throw new AuthorizationDeniedError();
  }

  const updated = await prisma.$executeRaw(
    Prisma.sql`
      UPDATE "User"
      SET "name" = ${input.name},
          "phone" = ${input.phone},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${actor.id}
        AND "role" = ${actor.role}::"UserRole"
        AND "isSuspended" = false
        AND "isAnonymized" = false
    `,
  );
  if (updated !== 1) return null;

  return prisma.user.findUnique({
    where: { id: actor.id },
    select: { name: true, email: true, phone: true, createdAt: true },
  });
}

export async function getSuperAdminPasswordHash(actor: SuperAdminActor) {
  if (!hasAdminConsoleAccess(actor.role)) {
    throw new AuthorizationDeniedError();
  }

  const rows = await prisma.$queryRaw<{ passwordHash: string }[]>(
    Prisma.sql`
      SELECT "passwordHash"
      FROM "User"
      WHERE "id" = ${actor.id}
        AND "role" = ${actor.role}::"UserRole"
        AND "isSuspended" = false
        AND "isAnonymized" = false
      LIMIT 1
    `,
  );
  return rows[0]?.passwordHash ?? null;
}

export async function updateSuperAdminPassword(
  actor: SuperAdminActor,
  currentPasswordHash: string,
  nextPasswordHash: string,
) {
  if (!hasAdminConsoleAccess(actor.role)) {
    throw new AuthorizationDeniedError();
  }

  const updated = await prisma.$executeRaw(
    Prisma.sql`
      UPDATE "User"
      SET "passwordHash" = ${nextPasswordHash},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${actor.id}
        AND "role" = ${actor.role}::"UserRole"
        AND "passwordHash" = ${currentPasswordHash}
        AND "isSuspended" = false
        AND "isAnonymized" = false
    `,
  );
  return updated === 1;
}
