import "server-only";

import { requireSuperAdminPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export async function getSuperAdminApplicationErrorDetail(id: string) {
  await requireSuperAdminPageUser("/super-admin/monitoring/application-errors");
  return prisma.applicationErrorLog.findUnique({
    where: { id },
    select: {
      id: true,
      source: true,
      level: true,
      message: true,
      createdAt: true,
    },
  });
}

export async function getSuperAdminBackupRunDetail(id: string) {
  await requireSuperAdminPageUser("/super-admin/monitoring/backup-history");
  return prisma.databaseBackupRun.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      trigger: true,
      provider: true,
      sizeBytes: true,
      reference: true,
      error: true,
      startedAt: true,
      completedAt: true,
    },
  });
}
