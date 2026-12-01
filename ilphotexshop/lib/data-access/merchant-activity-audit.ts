import "server-only";

import { Prisma } from "@prisma/client";

export type MerchantActivityAuditInput = {
  merchantId?: string | null;
  actorId: string;
  entityType: string;
  entityId?: string | null;
  entityLabel: string;
  action: string;
  details?: Prisma.InputJsonValue;
};

function toAuditJson(value: unknown): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toAuditJson);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, toAuditJson(entry)]),
    );
  }
  return String(value);
}

export function createAuditChanges(
  before: object,
  after: object,
  fields: string[],
): Prisma.InputJsonObject {
  return Object.fromEntries(fields.map((field) => {
    const previous = Reflect.get(before, field);
    const next = Reflect.get(after, field);
    return [
      field,
      {
        from: toAuditJson(previous),
        to: toAuditJson(next),
      },
    ];
  }));
}

export async function recordMerchantActivityAudit(
  transaction: Prisma.TransactionClient,
  input: MerchantActivityAuditInput,
) {
  await transaction.merchantActivityAudit.create({
    data: {
      merchantId: input.merchantId ?? null,
      actorId: input.actorId,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      entityLabel: input.entityLabel.slice(0, 200),
      action: input.action,
      ...(input.details === undefined ? {} : { details: input.details }),
    },
  });
}

export async function findMerchantWorkspaceId(
  transaction: Prisma.TransactionClient,
  userId: string,
) {
  const user = await transaction.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (user?.role === "seller") return userId;

  const membership = await transaction.merchantStaff.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { merchantId: true },
  });
  return membership?.merchantId ?? null;
}
