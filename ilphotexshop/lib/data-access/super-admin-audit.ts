import "server-only";

import { Prisma } from "@prisma/client";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { userIdSchema } from "@/lib/validation/users";

export type SuperAdminAuditRow = {
  id: string;
  source: "role" | "merchant" | "kyc" | "activity";
  module: string;
  actorName: string;
  actorEmail: string;
  subject: string;
  action: string;
  detail: string;
  reason: string | null;
  createdAt: Date;
};

export type SuperAdminAuditSource = SuperAdminAuditRow["source"];

export async function getSuperAdminAuditLog(
  search: string,
  source?: SuperAdminAuditSource,
) {
  await requireSuperAdminPageUser("/super-admin/security/audit-logs");

  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 30);
  const searchPattern = search ? `%${search}%` : null;
  const eventFilter = Prisma.sql`
    WHERE (${source ?? null}::text IS NULL OR "source" = ${source ?? null})
      AND (
        ${searchPattern}::text IS NULL
        OR "actorName" ILIKE ${searchPattern}
        OR "actorEmail" ILIKE ${searchPattern}
        OR "subject" ILIKE ${searchPattern}
        OR "action" ILIKE ${searchPattern}
        OR "detail" ILIKE ${searchPattern}
        OR "reason" ILIKE ${searchPattern}
      )
  `;
  const eventRows = Prisma.sql`
    SELECT
      log."id",
      'role'::text AS "source",
      'User roles'::text AS "module",
      actor."name" AS "actorName",
      actor."email" AS "actorEmail",
      target."name" || ' · ' || target."email" AS "subject",
      'Role change'::text AS "action",
      log."previousRole"::text || ' -> ' || log."newRole"::text AS "detail",
      NULL::text AS "reason",
      log."createdAt"
    FROM "UserRoleAudit" log
    INNER JOIN "User" actor ON actor."id" = log."actorId"
    INNER JOIN "User" target ON target."id" = log."targetId"

    UNION ALL

    SELECT
      log."id",
      'merchant'::text AS "source",
      'Merchant access'::text AS "module",
      actor."name" AS "actorName",
      actor."email" AS "actorEmail",
      target."name" || ' · ' || target."email" AS "subject",
      log."action"::text AS "action",
      'Merchant account access'::text AS "detail",
      log."reason",
      log."createdAt"
    FROM "MerchantAccessAudit" log
    INNER JOIN "User" actor ON actor."id" = log."actorId"
    INNER JOIN "User" target ON target."id" = log."targetId"

    UNION ALL

    SELECT
      log."id",
      'kyc'::text AS "source",
      'Merchant KYC'::text AS "module",
      actor."name" AS "actorName",
      actor."email" AS "actorEmail",
      'Application ' || log."applicationId" AS "subject",
      log."action"::text AS "action",
      'KYC decision'::text AS "detail",
      log."reason",
      log."createdAt"
    FROM "MerchantKycAudit" log
    INNER JOIN "User" actor ON actor."id" = log."actorId"

    UNION ALL

    SELECT
      'staff:' || log."id" AS "id",
      'activity'::text AS "source",
      'Merchant staff'::text AS "module",
      actor."name" AS "actorName",
      actor."email" AS "actorEmail",
      target."name" || ' · ' || target."email" AS "subject",
      log."action"::text AS "action",
      log."detail" || CASE WHEN log."success" THEN '' ELSE ' · Failed' END AS "detail",
      NULL::text AS "reason",
      log."createdAt"
    FROM "MerchantStaffAudit" log
    INNER JOIN "User" actor ON actor."id" = log."actorId"
    INNER JOIN "User" target ON target."id" = log."targetId"

    UNION ALL

    SELECT
      log."id",
      'activity'::text AS "source",
      CASE log."entityType"
        WHEN 'product' THEN 'Merchant products'
        WHEN 'settings' THEN 'Merchant settings'
        WHEN 'shop' THEN 'Merchant shop'
        WHEN 'device' THEN 'Security devices'
        WHEN 'session' THEN 'Security sessions'
        WHEN 'security' THEN 'Account security'
        ELSE 'Merchant activity'
      END AS "module",
      actor."name" AS "actorName",
      actor."email" AS "actorEmail",
      COALESCE(merchant."name" || ' · ', '') || log."entityLabel" AS "subject",
      log."action" AS "action",
      COALESCE(log."details"::text, 'Activity recorded') AS "detail",
      NULL::text AS "reason",
      log."createdAt"
    FROM "MerchantActivityAudit" log
    INNER JOIN "User" actor ON actor."id" = log."actorId"
    LEFT JOIN "User" merchant ON merchant."id" = log."merchantId"
  `;

  const [counts, filteredCountRows, rows] = await prisma.$transaction([
    prisma.$queryRaw<
      {
        roleChanges: number;
        recentRoleChanges: number;
        merchantAccess: number;
        recentMerchantAccess: number;
        kycDecisions: number;
        recentKycDecisions: number;
        activityEvents: number;
        recentActivityEvents: number;
        staffActivity: number;
        recentStaffActivity: number;
      }[]
    >(
      Prisma.sql`
        SELECT
          (SELECT COUNT(*)::int FROM "UserRoleAudit") AS "roleChanges",
          (SELECT COUNT(*)::int FROM "UserRoleAudit"
            WHERE "createdAt" >= ${start}) AS "recentRoleChanges",
          (SELECT COUNT(*)::int FROM "MerchantAccessAudit") AS "merchantAccess",
          (SELECT COUNT(*)::int FROM "MerchantAccessAudit"
            WHERE "createdAt" >= ${start}) AS "recentMerchantAccess",
          (SELECT COUNT(*)::int FROM "MerchantKycAudit") AS "kycDecisions",
          (SELECT COUNT(*)::int FROM "MerchantKycAudit"
            WHERE "createdAt" >= ${start}) AS "recentKycDecisions",
          (SELECT COUNT(*)::int FROM "MerchantActivityAudit") AS "activityEvents",
          (SELECT COUNT(*)::int FROM "MerchantActivityAudit"
            WHERE "createdAt" >= ${start}) AS "recentActivityEvents",
          (SELECT COUNT(*)::int FROM "MerchantStaffAudit") AS "staffActivity",
          (SELECT COUNT(*)::int FROM "MerchantStaffAudit"
            WHERE "createdAt" >= ${start}) AS "recentStaffActivity"
      `,
    ),
    prisma.$queryRaw<{ count: number }[]>(
      Prisma.sql`
        WITH audit_events AS (${eventRows})
        SELECT COUNT(*)::int AS count
        FROM audit_events
        ${eventFilter}
      `,
    ),
    prisma.$queryRaw<SuperAdminAuditRow[]>(
      Prisma.sql`
        WITH audit_events AS (${eventRows})
        SELECT *
        FROM audit_events
        ${eventFilter}
        ORDER BY "createdAt" DESC
        LIMIT 200
      `,
    ),
  ]);
  const totals = counts[0];
  const roleChanges = totals?.roleChanges ?? 0;
  const merchantAccess = totals?.merchantAccess ?? 0;
  const kycDecisions = totals?.kycDecisions ?? 0;
  const activityEvents = totals?.activityEvents ?? 0;
  const staffActivity = totals?.staffActivity ?? 0;

  return {
    total: roleChanges + merchantAccess + kycDecisions + activityEvents + staffActivity,
    recent:
      (totals?.recentRoleChanges ?? 0) +
      (totals?.recentMerchantAccess ?? 0) +
      (totals?.recentKycDecisions ?? 0) +
      (totals?.recentActivityEvents ?? 0) +
      (totals?.recentStaffActivity ?? 0),
    filteredTotal: filteredCountRows[0]?.count ?? 0,
    roleChanges,
    merchantAccess,
    kycDecisions,
    activityEvents,
    staffActivity,
    rows,
  };
}

export async function getSuperAdminActivityAuditDetail(auditId: string) {
  await requireSuperAdminPageUser("/super-admin/security/audit-logs");

  const isStaffAudit = auditId.startsWith("staff:");
  const parsedId = userIdSchema.safeParse(
    isStaffAudit ? auditId.slice("staff:".length) : auditId,
  );
  if (!parsedId.success) return null;

  if (isStaffAudit) {
    const entry = await prisma.merchantStaffAudit.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        action: true,
        detail: true,
        success: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
        target: { select: { name: true, email: true } },
        merchant: { select: { name: true, email: true } },
      },
    });
    if (!entry) return null;

    return {
      id: `staff:${entry.id}`,
      module: "Merchant staff",
      action: entry.action,
      detail: entry.detail,
      success: entry.success,
      entityType: null,
      entityId: null,
      actorName: entry.actor.name,
      actorEmail: entry.actor.email,
      subject: `${entry.target.name} · ${entry.target.email}`,
      merchant: entry.merchant
        ? `${entry.merchant.name} · ${entry.merchant.email}`
        : "Merchant account unavailable",
      createdAt: entry.createdAt,
    };
  }

  const entry = await prisma.merchantActivityAudit.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      entityType: true,
      entityId: true,
      entityLabel: true,
      action: true,
      details: true,
      createdAt: true,
      actor: { select: { name: true, email: true } },
      merchant: { select: { name: true, email: true } },
    },
  });
  if (!entry) return null;

  const moduleByEntityType: Record<string, string> = {
    product: "Merchant products",
    settings: "Merchant settings",
    shop: "Merchant shop",
    device: "Security devices",
    session: "Security sessions",
    security: "Account security",
  };
  return {
    id: entry.id,
    module: moduleByEntityType[entry.entityType] ?? "Merchant activity",
    action: entry.action,
    detail: entry.details
      ? JSON.stringify(entry.details, null, 2)
      : "Activity recorded",
    success: null,
    entityType: entry.entityType,
    entityId: entry.entityId ?? "Not recorded",
    subject: entry.entityLabel,
    actorName: entry.actor.name,
    actorEmail: entry.actor.email,
    merchant: entry.merchant
      ? `${entry.merchant.name} · ${entry.merchant.email}`
      : "Merchant account unavailable",
    createdAt: entry.createdAt,
  };
}
