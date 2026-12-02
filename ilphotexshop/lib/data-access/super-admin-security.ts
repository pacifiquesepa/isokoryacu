import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import {
  createAuditChanges,
  findMerchantWorkspaceId,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";
import { markSecuritySessionTokensRevoked } from "@/lib/data-access/security-auth";
import type { AnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export const SECURITY_PAGE_SIZE = 20;

export async function revokeSecuritySession(sessionId: string) {
  const admin = await requireSuperAdminPageUser("/super-admin/security/active-sessions");
  const result = await prisma.$transaction(async (transaction) => {
    const session = await transaction.securitySession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        deviceName: true,
        sessionToken: true,
      },
    });
    if (!session) return { revoked: false, sessionTokens: [] as string[] };
    const result = await transaction.securitySession.updateMany({
      where: { id: sessionId, isRevoked: false },
      data: { isRevoked: true, revokedAt: new Date() },
    });
    if (result.count === 1) {
      await recordMerchantActivityAudit(transaction, {
        merchantId: await findMerchantWorkspaceId(transaction, session.userId),
        actorId: admin.id,
        entityType: "session",
        entityId: session.id,
        entityLabel: session.deviceName ?? "Account session",
        action: "session_revoked_by_admin",
        details: {
          changedFields: ["isRevoked"],
          changes: createAuditChanges(
            { isRevoked: false },
            { isRevoked: true },
            ["isRevoked"],
          ),
        },
      });
    }
    return {
      revoked: result.count === 1,
      sessionTokens: result.count === 1 ? [session.sessionToken] : [],
    };
  });
  await markSecuritySessionTokensRevoked(result.sessionTokens);
  return result.revoked;
}

export async function revokeUserSecuritySessions(userId: string) {
  const result = await prisma.$transaction(async (transaction) => {
    const sessions = await transaction.securitySession.findMany({
      where: { userId, isRevoked: false },
      select: { sessionToken: true },
    });
    const result = await transaction.securitySession.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true, revokedAt: new Date() },
    });
    if (result.count > 0) {
      await recordMerchantActivityAudit(transaction, {
        merchantId: await findMerchantWorkspaceId(transaction, userId),
        actorId: userId,
        entityType: "session",
        entityId: userId,
        entityLabel: "All account sessions",
        action: "sessions_revoked",
        details: {
          changedFields: ["activeSessions"],
          changes: createAuditChanges(
            { activeSessions: result.count },
            { activeSessions: 0 },
            ["activeSessions"],
          ),
        },
      });
    }
    return {
      count: result.count,
      sessionTokens: sessions.map(({ sessionToken }) => sessionToken),
    };
  });
  await markSecuritySessionTokensRevoked(result.sessionTokens);
  return result.count;
}

export async function getAccountSecuritySessions(userId: string) {
  return prisma.securitySession.findMany({
    where: { userId },
    select: {
      id: true,
      ipAddress: true,
      deviceName: true,
      isRevoked: true,
      expiresAt: true,
      lastSeenAt: true,
      createdAt: true,
      revokedAt: true,
    },
    orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
    take: 50,
  });
}

export async function getAccountSecuritySession(userId: string, sessionId: string) {
  return prisma.securitySession.findFirst({
    where: { id: sessionId, userId },
    select: {
      id: true,
      ipAddress: true,
      deviceName: true,
      isRevoked: true,
      expiresAt: true,
      lastSeenAt: true,
      createdAt: true,
      revokedAt: true,
    },
  });
}

export async function revokeAccountSecuritySession(userId: string, sessionId: string) {
  const result = await prisma.$transaction(async (transaction) => {
    const session = await transaction.securitySession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true, deviceName: true, sessionToken: true },
    });
    if (!session) return { revoked: false, sessionTokens: [] as string[] };
    const result = await transaction.securitySession.updateMany({
      where: {
        id: sessionId,
        userId,
        isRevoked: false,
        expiresAt: { gt: new Date() },
      },
      data: { isRevoked: true, revokedAt: new Date() },
    });
    if (result.count === 1) {
      await recordMerchantActivityAudit(transaction, {
        merchantId: await findMerchantWorkspaceId(transaction, userId),
        actorId: userId,
        entityType: "session",
        entityId: session.id,
        entityLabel: session.deviceName ?? "Account session",
        action: "session_revoked",
        details: {
          changedFields: ["isRevoked"],
          changes: createAuditChanges(
            { isRevoked: false },
            { isRevoked: true },
            ["isRevoked"],
          ),
        },
      });
    }
    return {
      revoked: result.count === 1,
      sessionTokens: result.count === 1 ? [session.sessionToken] : [],
    };
  });
  await markSecuritySessionTokensRevoked(result.sessionTokens);
  return result.revoked;
}

export async function getSecurityLoginHistory(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/login-history");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = search
    ? { OR: [
        { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { ipAddress: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { deviceName: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ] }
    : {};
  const [rows, total, success, failed, blocked] = await prisma.$transaction([
    prisma.loginEvent.findMany({
      where,
      select: { id: true, email: true, outcome: true, reason: true, ipAddress: true, deviceName: true, createdAt: true, user: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SECURITY_PAGE_SIZE,
      skip: (safePage - 1) * SECURITY_PAGE_SIZE,
    }),
    prisma.loginEvent.count({ where }),
    prisma.loginEvent.count({ where: { outcome: "success" } }),
    prisma.loginEvent.count({ where: { outcome: "failed" } }),
    prisma.loginEvent.count({ where: { outcome: "blocked" } }),
  ]);
  return { rows, total, success, failed, blocked, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getSecurityLoginEventDetail(id: string) {
  await requireSuperAdminPageUser("/super-admin/security/login-history");
  return prisma.loginEvent.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      outcome: true,
      reason: true,
      ipAddress: true,
      deviceName: true,
      createdAt: true,
      user: { select: { name: true, role: true } },
    },
  });
}

export async function getSecuritySessions(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/active-sessions");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = search
    ? { OR: [
        { ipAddress: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { deviceName: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { user: { is: { email: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
      ] }
    : {};
  const [rows, total, active] = await prisma.$transaction([
    prisma.securitySession.findMany({
      where,
      select: { id: true, ipAddress: true, deviceName: true, isRevoked: true, expiresAt: true, lastSeenAt: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
      take: SECURITY_PAGE_SIZE,
      skip: (safePage - 1) * SECURITY_PAGE_SIZE,
    }),
    prisma.securitySession.count({ where }),
    prisma.securitySession.count({ where: { isRevoked: false, expiresAt: { gte: new Date() } } }),
  ]);
  return { rows, total, active, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getSecuritySessionDetail(sessionId: string) {
  await requireSuperAdminPageUser("/super-admin/security/active-sessions");
  return prisma.securitySession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      ipAddress: true,
      deviceName: true,
      isRevoked: true,
      expiresAt: true,
      lastSeenAt: true,
      createdAt: true,
      revokedAt: true,
      user: { select: { name: true, email: true, role: true } },
    },
  });
}

export async function getSecurityTwoFactorUsers(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/two-factor-authentication");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = search
    ? {
        OR: [
          { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
          { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : {};
  const [rows, total, enabled] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        twoFactorEnabled: true,
      },
      orderBy: [{ twoFactorEnabled: "desc" }, { email: "asc" }],
      take: SECURITY_PAGE_SIZE,
      skip: (safePage - 1) * SECURITY_PAGE_SIZE,
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { twoFactorEnabled: true } }),
  ]);
  return { rows, total, enabled, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getSecurityReport(range: AnalyticsDateRange) {
  await requireSuperAdminPageUser("/super-admin/security/security-reports");
  const [counts] = await prisma.$queryRaw<{
    total: number;
    success: number;
    failed: number;
    blocked: number;
    openAlerts: number;
    activeSessions: number;
    twoFactorEnabled: number;
    totalUsers: number;
  }[]>`
    WITH login_counts AS (
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE outcome = 'success')::int AS success,
        COUNT(*) FILTER (WHERE outcome = 'failed')::int AS failed,
        COUNT(*) FILTER (WHERE outcome = 'blocked')::int AS blocked
      FROM "LoginEvent"
      WHERE "createdAt" >= ${range.start} AND "createdAt" < ${range.endExclusive}
    )
    SELECT
      login_counts.total,
      login_counts.success,
      login_counts.failed,
      login_counts.blocked,
      (SELECT COUNT(*)::int FROM "SecurityAlert"
        WHERE status IN ('open', 'investigating')) AS "openAlerts",
      (SELECT COUNT(*)::int FROM "SecuritySession"
        WHERE "isRevoked" = false AND "expiresAt" > ${new Date()}) AS "activeSessions",
      (SELECT COUNT(*)::int FROM "User"
        WHERE "twoFactorEnabled" = true) AS "twoFactorEnabled",
      (SELECT COUNT(*)::int FROM "User"
        WHERE "isActive" = true AND "archivedAt" IS NULL
          AND "isSuspended" = false AND "isAnonymized" = false) AS "totalUsers"
    FROM login_counts
  `;
  return {
    since: range.start,
    until: new Date(range.endExclusive.getTime() - 1),
    ...counts,
  };
}

export async function getFailedLoginAttempts(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/failed-login-attempts");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = {
    outcome: { in: ["failed", "blocked"] as ("failed" | "blocked")[] },
    ...(search
      ? { OR: [
          { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
          { ipAddress: { contains: search, mode: Prisma.QueryMode.insensitive } },
        ] }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.loginEvent.findMany({
      where,
      select: { id: true, email: true, outcome: true, reason: true, ipAddress: true, deviceName: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SECURITY_PAGE_SIZE,
      skip: (safePage - 1) * SECURITY_PAGE_SIZE,
    }),
    prisma.loginEvent.count({ where }),
  ]);
  return { rows, total, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getIpMonitoring(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/ip-address-monitoring");
  const safePage = Math.max(1, Math.min(page, 500));
  const rows = await prisma.$queryRaw<
    { ipAddress: string; successCount: number; failedCount: number; lastSeenAt: Date }[]
  >(Prisma.sql`
    SELECT "ipAddress",
      COUNT(*) FILTER (WHERE "outcome" = 'success'::"LoginOutcome")::int AS "successCount",
      COUNT(*) FILTER (WHERE "outcome" IN ('failed'::"LoginOutcome", 'blocked'::"LoginOutcome"))::int AS "failedCount",
      MAX("createdAt") AS "lastSeenAt"
    FROM "LoginEvent"
    WHERE (${search ? search : ""} = '' OR "ipAddress" ILIKE ${`%${search}%`})
    GROUP BY "ipAddress"
    ORDER BY "lastSeenAt" DESC
    LIMIT ${SECURITY_PAGE_SIZE}
    OFFSET ${(safePage - 1) * SECURITY_PAGE_SIZE}
  `);
  const totalRows = await prisma.$queryRaw<{ count: number }[]>(
    Prisma.sql`
      SELECT COUNT(DISTINCT "ipAddress")::int AS count
      FROM "LoginEvent"
      WHERE (${search ? search : ""} = '' OR "ipAddress" ILIKE ${`%${search}%`})
    `,
  );
  return { rows, total: totalRows[0]?.count ?? 0, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getSecurityAlerts(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/security-alerts");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = search
    ? { OR: [
        { title: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { description: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { ipAddress: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ] }
    : {};
  const [rows, total, open] = await prisma.$transaction([
    prisma.securityAlert.findMany({
      where,
      select: { id: true, title: true, description: true, ipAddress: true, status: true, createdAt: true, resolvedAt: true, user: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SECURITY_PAGE_SIZE,
      skip: (safePage - 1) * SECURITY_PAGE_SIZE,
    }),
    prisma.securityAlert.count({ where }),
    prisma.securityAlert.count({ where: { status: "open" } }),
  ]);
  return { rows, total, open, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getSecurityAlertDetail(id: string) {
  await requireSuperAdminPageUser("/super-admin/security/security-alerts");
  return prisma.securityAlert.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      ipAddress: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      resolvedAt: true,
      user: { select: { name: true } },
    },
  });
}

export async function updateSecurityAlert(actorId: string, id: string, status: "open" | "investigating" | "resolved" | "dismissed") {
  await requireSuperAdminPageUser("/super-admin/security/security-alerts");
  const result = await prisma.securityAlert.updateMany({
    where: { id },
    data: { status, resolvedById: status === "resolved" || status === "dismissed" ? actorId : null, resolvedAt: status === "resolved" || status === "dismissed" ? new Date() : null },
  });
  return result.count === 1;
}

export async function getSecurityDevices(search: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/security/device-management");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = search
    ? { OR: [
        { deviceName: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { lastIpAddress: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { user: { is: { email: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
      ] }
    : {};
  const [rows, total, trusted, blocked] = await prisma.$transaction([
    prisma.securityDevice.findMany({
      where,
      select: { id: true, deviceName: true, lastIpAddress: true, trusted: true, blocked: true, lastSeenAt: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
      take: SECURITY_PAGE_SIZE,
      skip: (safePage - 1) * SECURITY_PAGE_SIZE,
    }),
    prisma.securityDevice.count({ where }),
    prisma.securityDevice.count({ where: { trusted: true } }),
    prisma.securityDevice.count({ where: { blocked: true } }),
  ]);
  return { rows, total, trusted, blocked, page: safePage, pageSize: SECURITY_PAGE_SIZE };
}

export async function getSecurityDeviceDetail(deviceId: string) {
  await requireSuperAdminPageUser("/super-admin/security/device-management");
  return prisma.securityDevice.findUnique({
    where: { id: deviceId },
    select: {
      id: true,
      deviceName: true,
      lastIpAddress: true,
      trusted: true,
      blocked: true,
      lastSeenAt: true,
      createdAt: true,
      updatedAt: true,
      user: { select: { name: true, email: true, role: true } },
    },
  });
}

export async function updateSecurityDevice(id: string, action: "trust" | "untrust" | "block" | "unblock") {
  const admin = await requireSuperAdminPageUser("/super-admin/security/device-management");
  return prisma.$transaction(async (transaction) => {
    const device = await transaction.securityDevice.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        deviceName: true,
        trusted: true,
        blocked: true,
      },
    });
    if (!device) return false;
    const nextTrusted =
      action === "trust" ? true :
      action === "untrust" || action === "block" ? false :
      device.trusted;
    const nextBlocked =
      action === "block" ? true :
      action === "unblock" ? false :
      device.blocked;
    const data = { trusted: nextTrusted, blocked: nextBlocked };
    const result = await transaction.securityDevice.updateMany({ where: { id }, data });
    if (result.count === 1) {
      const changedFields = [
        ...(device.trusted !== nextTrusted ? ["trusted"] : []),
        ...(device.blocked !== nextBlocked ? ["blocked"] : []),
      ];
      if (changedFields.length) {
        const actionNames = {
          trust: "device_trusted",
          untrust: "device_untrusted",
          block: "device_blocked",
          unblock: "device_unblocked",
        } as const;
        await recordMerchantActivityAudit(transaction, {
          merchantId: await findMerchantWorkspaceId(transaction, device.userId),
          actorId: admin.id,
          entityType: "device",
          entityId: device.id,
          entityLabel: device.deviceName,
          action: actionNames[action],
          details: {
            changedFields,
            changes: createAuditChanges(
              { trusted: device.trusted, blocked: device.blocked },
              { trusted: nextTrusted, blocked: nextBlocked },
              changedFields,
            ),
          },
        });
      }
    }
    return result.count === 1;
  });
}

export async function getSecurityPolicies() {
  await requireSuperAdminPageUser("/super-admin/security/password-access-policies");
  const [rows] = await prisma.$transaction([prisma.securityPolicy.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] })]);
  return rows;
}

export async function upsertSecurityPolicy(actorId: string, input: { id?: string; type: "password" | "session" | "access"; name: string; value: string }) {
  await requireSuperAdminPageUser("/super-admin/security/password-access-policies");
  const id = input.id || `${input.type}:${input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return prisma.securityPolicy.upsert({
    where: { id },
    create: { id, type: input.type, name: input.name, value: input.value, updatedById: actorId },
    update: { type: input.type, name: input.name, value: input.value, updatedById: actorId },
  });
}
