import "server-only";

import {
  OrderPaymentMode,
  OrderPaymentProofStatus,
  OrderStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import type { AnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export async function getSuperAdminFinancialOverview(
  range: AnalyticsDateRange,
  path = "/super-admin/finance",
) {
  await requireSuperAdminPageUser(path);
  const [orders, paymentProofs] = await prisma.$transaction([
    prisma.$queryRaw<
      { currency: string; status: string; count: number; subtotal: string }[]
    >(Prisma.sql`
      SELECT
        "currency",
        "status"::text AS "status",
        COUNT(*)::int AS "count",
        COALESCE(SUM("subtotal"), 0)::text AS "subtotal"
      FROM "Order"
      WHERE "createdAt" >= ${range.start} AND "createdAt" < ${range.endExclusive}
      GROUP BY "currency", "status"
      ORDER BY "currency" ASC, "status" ASC
    `),
    prisma.$queryRaw<
      { currency: string; status: string; count: number; amount: string }[]
    >(Prisma.sql`
      SELECT
        "currency",
        "status"::text AS "status",
        COUNT(*)::int AS "count",
        COALESCE(SUM("amount"), 0)::text AS "amount"
      FROM "OrderPaymentProof"
      WHERE "createdAt" >= ${range.start} AND "createdAt" < ${range.endExclusive}
      GROUP BY "currency", "status"
      ORDER BY "currency" ASC, "status" ASC
    `),
  ]);

  return {
    orders: orders.map((entry) => ({
      currency: entry.currency.trim(),
      status: entry.status,
      count: entry.count,
      subtotal: entry.subtotal,
    })),
    paymentProofs: paymentProofs.map((entry) => ({
      currency: entry.currency.trim(),
      status: entry.status,
      count: entry.count,
      amount: entry.amount,
    })),
  };
}

export async function getSuperAdminPlatformCommissions(
  range: AnalyticsDateRange,
) {
  await requireSuperAdminPageUser(
    "/super-admin/finance/platform-commissions",
  );
  const items = await prisma.orderItem.findMany({
    where: {
      order: {
        is: {
          status: OrderStatus.fulfilled,
          createdAt: {
            gte: range.start,
            lt: range.endExclusive,
          },
          OR: [
            {
              paymentProofs: {
                some: { status: OrderPaymentProofStatus.approved },
              },
            },
            {
              paymentMode: OrderPaymentMode.cash_on_delivery,
              cashCollectedAt: { not: null },
            },
          ],
        },
      },
      platformCommissionTotal: { gt: 0 },
    },
    select: {
      sellerId: true,
      sellerName: true,
      platformCommissionTotal: true,
      lineTotal: true,
      order: {
        select: {
          id: true,
          createdAt: true,
          currency: true,
        },
      },
    },
    orderBy: [
      { order: { createdAt: "desc" } },
      { id: "desc" },
    ],
    take: 1000,
  });

  const byCurrency = new Map<string, number>();
  const byMerchant = new Map<
    string,
    { name: string; commission: number; sales: number; items: number }
  >();
  for (const item of items) {
    const currency = item.order.currency;
    byCurrency.set(
      currency,
      (byCurrency.get(currency) ?? 0) + item.platformCommissionTotal,
    );
    const merchantKey = item.sellerId ?? item.sellerName;
    const merchant = byMerchant.get(merchantKey) ?? {
      name: item.sellerName,
      commission: 0,
      sales: 0,
      items: 0,
    };
    merchant.commission += item.platformCommissionTotal;
    merchant.sales += item.lineTotal;
    merchant.items += 1;
    byMerchant.set(merchantKey, merchant);
  }

  return {
    totalsByCurrency: [...byCurrency.entries()].map(([currency, amount]) => ({
      currency,
      amount,
    })),
    merchants: [...byMerchant.entries()]
      .map(([id, merchant]) => ({ id, ...merchant }))
      .sort((a, b) => b.commission - a.commission),
    items: items.map((item) => ({
      orderId: item.order.id,
      orderDate: item.order.createdAt,
      merchantName: item.sellerName,
      currency: item.order.currency,
      sales: item.lineTotal,
      commission: item.platformCommissionTotal,
    })),
  };
}

export async function getSuperAdminMerchantEarnings(
  range: AnalyticsDateRange,
) {
  await requireSuperAdminPageUser("/super-admin/finance/merchant-earnings");
  const paidOrderWhere = {
    status: OrderStatus.fulfilled,
    createdAt: {
      gte: range.start,
      lt: range.endExclusive,
    },
    OR: [
      {
        paymentProofs: {
          some: { status: OrderPaymentProofStatus.approved },
        },
      },
      {
        paymentMode: OrderPaymentMode.cash_on_delivery,
        cashCollectedAt: { not: null },
      },
    ],
  } satisfies Prisma.OrderWhereInput;

  const [itemRows, payouts] = await Promise.all([
    prisma.orderItem.findMany({
      where: {
        order: { is: paidOrderWhere },
      },
      select: {
        sellerId: true,
        sellerName: true,
        merchantLineTotal: true,
        platformCommissionTotal: true,
        order: { select: { currency: true } },
      },
      take: 5000,
    }),
    prisma.merchantPayout.findMany({
      where: {
        status: "paid",
        requestedAt: {
          gte: range.start,
          lt: range.endExclusive,
        },
      },
      select: {
        merchantId: true,
        amount: true,
        currency: true,
        merchant: { select: { name: true } },
      },
    }),
  ]);

  const merchants = new Map<
    string,
    {
      name: string;
      earnings: number;
      commission: number;
      paidOut: number;
      currency: string;
    }
  >();
  for (const item of itemRows) {
    if (!item.sellerId) continue;
    const row = merchants.get(item.sellerId) ?? {
      name: item.sellerName,
      earnings: 0,
      commission: 0,
      paidOut: 0,
      currency: item.order.currency,
    };
    row.earnings += item.merchantLineTotal;
    row.commission += item.platformCommissionTotal;
    merchants.set(item.sellerId, row);
  }
  for (const payout of payouts) {
    const row = merchants.get(payout.merchantId) ?? {
      name: payout.merchant.name,
      earnings: 0,
      commission: 0,
      paidOut: 0,
      currency: payout.currency,
    };
    row.paidOut += payout.amount;
    merchants.set(payout.merchantId, row);
  }

  return [...merchants.entries()]
    .map(([id, row]) => ({
      id,
      ...row,
      available: Math.max(row.earnings - row.paidOut, 0),
    }))
    .sort((a, b) => b.earnings - a.earnings);
}

export async function getSuperAdminTaxReport(
  range: AnalyticsDateRange,
) {
  await requireSuperAdminPageUser("/super-admin/finance/tax-reports");
  const where = {
    createdAt: {
      gte: range.start,
      lt: range.endExclusive,
    },
    taxAmount: { gt: 0 },
  };
  const [totalOrders, groupedTotals, orders] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.groupBy({
      by: ["currency"],
      where,
      _sum: { taxAmount: true, subtotal: true },
      _count: { id: true },
      orderBy: { currency: "asc" },
    }),
    prisma.order.findMany({
      where,
      select: {
        id: true,
        createdAt: true,
        currency: true,
        subtotal: true,
        taxRateBasisPoints: true,
        taxAmount: true,
        status: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 1000,
    }),
  ]);

  return {
    totalOrders,
    rows: orders,
    totals: groupedTotals.map((row) => ({
      currency: row.currency,
      taxAmount: row._sum?.taxAmount ?? 0,
      taxableSubtotal: row._sum?.subtotal ?? 0,
      orders: typeof row._count === "object" ? row._count.id ?? 0 : 0,
    })),
  };
}
