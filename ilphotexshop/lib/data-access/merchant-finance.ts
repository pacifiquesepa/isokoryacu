import "server-only";

import {
  MerchantFinancialChangeStatus,
  MerchantPayoutStatus,
  OrderPaymentMode,
  OrderPaymentProofStatus,
  OrderStatus,
  type OrderStatus as OrderStatusValue,
  PaymentAccountType,
  Prisma,
  RefundStatus,
  UserRole,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import type { User } from "@prisma/client";
import {
  AuthorizationDeniedError,
  requireSuperAdminPageUser,
} from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { decryptTotpSecret, verifyTotp } from "@/lib/security-totp";
import type {
  MerchantFinancialChange,
  MerchantFinancialChangeReview,
  MerchantPayoutReview,
} from "@/lib/validation/merchant-finance";

type MerchantActor = Pick<User, "id" | "role">;

export type MerchantFinanceOrder = {
  id: string;
  status: OrderStatusValue;
  currency: string;
  createdAt: Date;
  paymentStatus: "verified" | "pending";
  totalSales: number;
  grossEarnings: number;
  platformCommission: number;
  refundDeduction: number;
  netEarnings: number;
  refundStatus: "pending" | "refunded" | null;
  items: {
    productName: string;
    quantity: number;
    merchantEarnings: number;
    platformCommission: number;
  }[];
};

const eligibleItemsWhere = (merchantId: string): Prisma.OrderItemWhereInput => ({
  sellerId: merchantId,
  order: {
    is: {
      status: OrderStatus.fulfilled,
      refunds: {
        none: {
          status: {
            in: [
              RefundStatus.requested,
              RefundStatus.approved,
              RefundStatus.refunded,
            ],
          },
        },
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
});

function assertMerchant(actor: MerchantActor) {
  if (actor.role !== UserRole.seller) throw new AuthorizationDeniedError();
}

function maskDestination(value: string) {
  const visible = value.slice(-4);
  return `${"*".repeat(Math.max(4, value.length - visible.length))}${visible}`;
}

async function getBalance(transaction: Prisma.TransactionClient, merchantId: string) {
  const where = eligibleItemsWhere(merchantId);
  const [earnings, payouts] = await Promise.all([
    transaction.orderItem.aggregate({
      where,
      _sum: {
        merchantLineTotal: true,
        platformCommissionTotal: true,
      },
    }),
    transaction.merchantPayout.groupBy({
      by: ["status"],
      where: {
        merchantId,
        status: {
          in: [MerchantPayoutStatus.requested, MerchantPayoutStatus.paid],
        },
      },
      _sum: { amount: true },
    }),
  ]);
  const paid = payouts.find((row) => row.status === MerchantPayoutStatus.paid)?._sum
    .amount ?? 0;
  const reserved = payouts.find(
    (row) => row.status === MerchantPayoutStatus.requested,
  )?._sum.amount ?? 0;
  const earned = earnings._sum.merchantLineTotal ?? 0;
  const committed = paid + reserved;
  return {
    earned,
    platformCommission: earnings._sum.platformCommissionTotal ?? 0,
    paid,
    reserved,
    available: Math.max(0, earned - committed),
    reservationsCovered: earned >= committed,
  };
}

export async function getMerchantFinanceData(actor: MerchantActor) {
  assertMerchant(actor);
  const [balance, profile, pendingChange, changeHistory, payouts] = await Promise.all([
    getBalance(prisma, actor.id),
    prisma.merchantFinancialProfile.findUnique({
      where: { merchantId: actor.id },
      select: {
        accountName: true,
        bankName: true,
        bankBranch: true,
        bankAccountNumber: true,
        mobileMoneyProvider: true,
        mobileMoneyNumber: true,
        currency: true,
        isVerified: true,
      },
    }),
    prisma.merchantFinancialChangeRequest.findFirst({
      where: { merchantId: actor.id, status: MerchantFinancialChangeStatus.pending },
      select: { id: true, requestedAt: true },
      orderBy: { requestedAt: "desc" },
    }),
    prisma.merchantFinancialChangeRequest.findMany({
      where: { merchantId: actor.id },
      select: {
        id: true,
        status: true,
        reviewNote: true,
        requestedAt: true,
        reviewedAt: true,
        reviewedBy: { select: { name: true, email: true } },
      },
      orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
    prisma.merchantPayout.findMany({
      where: { merchantId: actor.id },
      select: {
        id: true,
        amount: true,
        currency: true,
        status: true,
        destinationName: true,
        destinationType: true,
        destinationProvider: true,
        destinationNumber: true,
        transactionReference: true,
        reviewNote: true,
        requestedAt: true,
        processedAt: true,
      },
      orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
  ]);

  const destinations = profile
    ? [
        ...(profile.bankName && profile.bankAccountNumber
          ? [
              {
                type: PaymentAccountType.bank,
                provider: profile.bankName,
                maskedNumber: maskDestination(profile.bankAccountNumber),
              },
            ]
          : []),
        ...(profile.mobileMoneyProvider && profile.mobileMoneyNumber
          ? [
              {
                type: PaymentAccountType.mobile_money,
                provider: profile.mobileMoneyProvider,
                maskedNumber: maskDestination(profile.mobileMoneyNumber),
              },
            ]
          : []),
      ]
    : [];
  return {
    balance,
    profile: profile
      ? {
          accountName: profile.accountName,
          bankBranch: profile.bankBranch,
          currency: profile.currency,
          isVerified: profile.isVerified,
          destinations,
        }
      : null,
    pendingChange,
    changeHistory,
    payouts: payouts.map(({ destinationNumber, ...payout }) => ({
      ...payout,
      destinationNumber: maskDestination(destinationNumber),
    })),
  };
}

export async function getMerchantPayoutHistory(
  actor: MerchantActor,
  options: {
    page?: number;
    limit?: number;
    status?: MerchantPayoutStatus;
    processedFrom?: Date;
    processedTo?: Date;
  } = {},
) {
  assertMerchant(actor);
  const limit = Math.max(1, Math.min(options.limit ?? 50, 100));
  const where: Prisma.MerchantPayoutWhereInput = {
    merchantId: actor.id,
    ...(options.status ? { status: options.status } : {}),
    ...(options.processedFrom || options.processedTo
      ? {
          processedAt: {
            ...(options.processedFrom ? { gte: options.processedFrom } : {}),
            ...(options.processedTo ? { lt: options.processedTo } : {}),
          },
        }
      : {}),
  };
  const result = await prisma.$transaction(async (transaction) => {
    const total = await transaction.merchantPayout.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(
      Math.max(1, Math.floor(options.page ?? 1)),
      pageCount,
    );
    const payouts = await transaction.merchantPayout.findMany({
      where,
      select: {
        id: true,
        amount: true,
        currency: true,
        status: true,
        destinationName: true,
        destinationType: true,
        destinationProvider: true,
        destinationNumber: true,
        transactionReference: true,
        reviewNote: true,
        requestedAt: true,
        processedAt: true,
      },
      orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
      take: limit,
      skip: (page - 1) * limit,
    });
    return { payouts, page, pageCount, total };
  });
  return {
    ...result,
    payouts: result.payouts.map(({ destinationNumber, ...payout }) => ({
      ...payout,
      destinationNumber: maskDestination(destinationNumber),
    })),
  };
}

export async function getMerchantFinanceSummary(actor: MerchantActor) {
  assertMerchant(actor);
  return getBalance(prisma, actor.id);
}

export type MerchantPayoutRow = {
  id: string;
  amount: number;
  currency: string;
  status: MerchantPayoutStatus;
  destinationName: string;
  destinationType: PaymentAccountType;
  destinationProvider: string;
  destinationNumber: string;
  transactionReference: string | null;
  reviewNote: string | null;
  requestedAt: Date;
  processedAt: Date | null;
};

type MerchantFinanceDateRange = {
  from?: Date;
  to?: Date;
};

function getPaidOrderConditions(range: MerchantFinanceDateRange = {}) {
  return {
    AND: [
      {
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
      ...(range.from || range.to
        ? [
            {
              createdAt: {
                ...(range.from ? { gte: range.from } : {}),
                ...(range.to ? { lt: range.to } : {}),
              },
            },
          ]
        : []),
    ],
  } satisfies Prisma.OrderWhereInput;
}

export async function getMerchantFinanceEarnings(
  actor: MerchantActor,
  range: MerchantFinanceDateRange = {},
) {
  assertMerchant(actor);
  const paidConditions = getPaidOrderConditions(range);
  const [completedSales, pendingSales, refunds, balance] = await Promise.all([
    prisma.orderItem.aggregate({
      where: {
        sellerId: actor.id,
        order: { is: { status: OrderStatus.fulfilled, ...paidConditions } },
      },
      _sum: {
        lineTotal: true,
        merchantLineTotal: true,
        platformCommissionTotal: true,
      },
    }),
    prisma.orderItem.aggregate({
      where: {
        sellerId: actor.id,
        order: {
          is: {
            status: { notIn: [OrderStatus.fulfilled, OrderStatus.cancelled] },
            ...paidConditions,
          },
        },
      },
      _sum: { merchantLineTotal: true },
    }),
    prisma.orderRefund.findMany({
      where: {
        status: RefundStatus.refunded,
        order: {
          items: { some: { sellerId: actor.id } },
          ...(range.from || range.to
            ? {
                createdAt: {
                  ...(range.from ? { gte: range.from } : {}),
                  ...(range.to ? { lt: range.to } : {}),
                },
              }
            : {}),
        },
      },
      select: {
        amount: true,
        order: {
          select: {
            id: true,
            subtotal: true,
            items: {
              where: { sellerId: actor.id },
              select: { merchantLineTotal: true },
            },
          },
        },
      },
    }),
    getBalance(prisma, actor.id),
  ]);
  const refundsByOrder = new Map<string, {
    amount: number;
    subtotal: number;
    merchantSales: number;
  }>();
  for (const refund of refunds) {
    const current = refundsByOrder.get(refund.order.id);
    refundsByOrder.set(refund.order.id, {
      amount: (current?.amount ?? 0) + refund.amount,
      subtotal: refund.order.subtotal,
      merchantSales:
        current?.merchantSales ??
        refund.order.items.reduce((sum, item) => sum + item.merchantLineTotal, 0),
    });
  }
  const refundDeductions = [...refundsByOrder.values()].reduce(
    (total, refund) => {
      if (refund.subtotal <= 0) return total;
      const boundedRefund = Math.min(refund.amount, refund.subtotal);
      return total + Math.round(
        boundedRefund * Math.min(1, refund.merchantSales / refund.subtotal),
      );
    },
    0,
  );
  const totalSales = completedSales._sum.lineTotal ?? 0;
  const grossEarnings = completedSales._sum.merchantLineTotal ?? 0;
  return {
    totalSales,
    grossEarnings,
    platformCommission: completedSales._sum.platformCommissionTotal ?? 0,
    refundDeductions,
    netEarnings: grossEarnings - refundDeductions,
    pendingEarnings: pendingSales._sum.merchantLineTotal ?? 0,
    eligibleEarnings: balance.earned,
    availableBalance: balance.available,
    reservedPayouts: balance.reserved,
    totalPaidOut: balance.paid,
  };
}

export async function getMerchantFinanceOrderHistory(
  actor: MerchantActor,
  options: {
    page?: number;
    limit?: number;
    from?: Date;
    to?: Date;
    pendingOnly?: boolean;
    settledOnly?: boolean;
  } = {},
): Promise<{
  orders: MerchantFinanceOrder[];
  page: number;
  pageCount: number;
  total: number;
}> {
  assertMerchant(actor);
  const limit = Math.max(1, Math.min(options.limit ?? 50, 100));
  const where: Prisma.OrderWhereInput = {
    items: { some: { sellerId: actor.id } },
    ...(options.from || options.to
      ? {
          createdAt: {
            ...(options.from ? { gte: options.from } : {}),
            ...(options.to ? { lt: options.to } : {}),
          },
        }
      : {}),
    ...(options.pendingOnly
      ? {
          status: { notIn: [OrderStatus.fulfilled, OrderStatus.cancelled] },
          ...getPaidOrderConditions(),
        }
      : {}),
    ...(options.settledOnly
      ? {
          status: OrderStatus.fulfilled,
          ...getPaidOrderConditions({
            ...(options.from ? { from: options.from } : {}),
            ...(options.to ? { to: options.to } : {}),
          }),
        }
      : {}),
  };
  const result = await prisma.$transaction(async (transaction) => {
    const total = await transaction.order.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(
      Math.max(1, Math.floor(options.page ?? 1)),
      pageCount,
    );
    const orders = await transaction.order.findMany({
      where,
      select: {
        id: true,
        status: true,
        currency: true,
        subtotal: true,
        createdAt: true,
        paymentMode: true,
        cashCollectedAt: true,
        paymentProofs: {
          where: { status: OrderPaymentProofStatus.approved },
          select: { id: true },
        },
        items: {
          where: { sellerId: actor.id },
          select: {
            productName: true,
            quantity: true,
            lineTotal: true,
            merchantLineTotal: true,
            platformCommissionTotal: true,
          },
        },
        refunds: {
          select: { amount: true, status: true, currency: true },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      skip: (page - 1) * limit,
    });
    return { orders, page, pageCount, total };
  });
  return {
    ...result,
    orders: result.orders.map((order) => {
      const totalSales = order.items.reduce((sum, item) => sum + item.lineTotal, 0);
      const grossEarnings = order.items.reduce(
        (sum, item) => sum + item.merchantLineTotal,
        0,
      );
      const platformCommission = order.items.reduce(
        (sum, item) => sum + item.platformCommissionTotal,
        0,
      );
      const refundedAmount = order.refunds
        .filter((refund) => refund.status === RefundStatus.refunded)
        .reduce((sum, refund) => sum + refund.amount, 0);
      const allocatedRefund = order.subtotal > 0
        ? Math.round(
            Math.min(refundedAmount, order.subtotal) *
            Math.min(1, grossEarnings / order.subtotal),
          )
        : 0;
      const refundStatus = order.refunds.some((refund) =>
        refund.status === RefundStatus.requested ||
        refund.status === RefundStatus.approved,
      )
        ? "pending"
        : order.refunds.some((refund) => refund.status === RefundStatus.refunded)
          ? "refunded"
          : null;
      return {
        id: order.id,
        status: order.status,
        currency: order.currency.trim(),
        createdAt: order.createdAt,
        paymentStatus:
          order.paymentProofs.length > 0 || order.cashCollectedAt
            ? "verified"
            : "pending",
        totalSales,
        grossEarnings,
        platformCommission,
        refundDeduction: allocatedRefund,
        netEarnings: grossEarnings - allocatedRefund,
        refundStatus,
        items: order.items.map((item) => ({
          productName: item.productName,
          quantity: item.quantity,
          merchantEarnings: item.merchantLineTotal,
          platformCommission: item.platformCommissionTotal,
        })),
      };
    }),
  };
}

export class MerchantPayoutNotAvailableError extends Error {
  constructor(message = "The requested payout is not available") {
    super(message);
    this.name = "MerchantPayoutNotAvailableError";
  }
}

export class MerchantPayoutConflictError extends Error {
  constructor() {
    super("This payout request has already been processed");
    this.name = "MerchantPayoutConflictError";
  }
}

export class MerchantFinancialChangeConflictError extends Error {
  constructor() {
    super("A payout destination change is already awaiting review");
    this.name = "MerchantFinancialChangeConflictError";
  }
}

export class MerchantFinancialChangeAuthenticatorRequiredError extends Error {
  constructor() {
    super("Authenticator two-factor authentication must be enabled first");
    this.name = "MerchantFinancialChangeAuthenticatorRequiredError";
  }
}

export class MerchantFinancialChangeVerificationError extends Error {
  constructor() {
    super("Password or authenticator code is invalid");
    this.name = "MerchantFinancialChangeVerificationError";
  }
}

export async function createMerchantPayoutRequest(
  actor: MerchantActor,
  amount: number,
  destinationType: "bank" | "mobile_money",
) {
  assertMerchant(actor);
  return prisma.$transaction(
    async (transaction) => {
      await transaction.$queryRaw(
        Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${actor.id} FOR UPDATE`,
      );
      const pendingChange =
        await transaction.merchantFinancialChangeRequest.findFirst({
          where: {
            merchantId: actor.id,
            status: MerchantFinancialChangeStatus.pending,
          },
          select: { id: true },
        });
      if (pendingChange) {
        throw new MerchantPayoutNotAvailableError(
          "New payout requests are paused while a payout account change awaits review",
        );
      }
      const profile = await transaction.merchantFinancialProfile.findUnique({
        where: { merchantId: actor.id },
      });
      if (!profile || !profile.isVerified) {
        throw new MerchantPayoutNotAvailableError(
          "A verified payout account is required before requesting a payout",
        );
      }
      const destination =
        destinationType === PaymentAccountType.bank
          ? profile.bankName && profile.bankAccountNumber
            ? {
                type: PaymentAccountType.bank,
                provider: profile.bankName,
                number: profile.bankAccountNumber,
              }
            : null
          : profile.mobileMoneyProvider && profile.mobileMoneyNumber
            ? {
                type: PaymentAccountType.mobile_money,
                provider: profile.mobileMoneyProvider,
                number: profile.mobileMoneyNumber,
              }
            : null;
      if (!destination) {
        throw new MerchantPayoutNotAvailableError(
          "The selected payout destination is not available",
        );
      }
      const balance = await getBalance(transaction, actor.id);
      if (amount > balance.available) {
        throw new MerchantPayoutNotAvailableError(
          "The payout amount exceeds your available balance",
        );
      }
      return transaction.merchantPayout.create({
        data: {
          merchantId: actor.id,
          amount,
          currency: profile.currency,
          destinationName: profile.accountName,
          destinationType: destination.type,
          destinationProvider: destination.provider,
          destinationNumber: destination.number,
        },
        select: { id: true, amount: true, currency: true, status: true },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function createMerchantFinancialChangeRequest(
  actor: MerchantActor,
  input: MerchantFinancialChange,
  verification: { password: string; authenticatorCode: string },
) {
  assertMerchant(actor);
  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw(
      Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${actor.id} FOR UPDATE`,
    );
    const account = await transaction.user.findUnique({
      where: { id: actor.id },
      select: {
        role: true,
        isActive: true,
        archivedAt: true,
        isSuspended: true,
        isAnonymized: true,
        passwordHash: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
      },
    });
    if (
      !account ||
      account.role !== UserRole.seller ||
      !account.isActive ||
      account.archivedAt ||
      account.isSuspended ||
      account.isAnonymized
    ) {
      throw new AuthorizationDeniedError();
    }
    if (!account.twoFactorEnabled || !account.twoFactorSecret) {
      throw new MerchantFinancialChangeAuthenticatorRequiredError();
    }
    if (!(await bcrypt.compare(verification.password, account.passwordHash))) {
      throw new MerchantFinancialChangeVerificationError();
    }
    if (
      !verifyTotp(
        decryptTotpSecret(account.twoFactorSecret),
        verification.authenticatorCode,
      )
    ) {
      throw new MerchantFinancialChangeVerificationError();
    }

    const pending = await transaction.merchantFinancialChangeRequest.findFirst({
      where: {
        merchantId: actor.id,
        status: MerchantFinancialChangeStatus.pending,
      },
      select: { id: true },
    });
    if (pending) throw new MerchantFinancialChangeConflictError();
    return transaction.merchantFinancialChangeRequest.create({
      data: { merchantId: actor.id, ...input },
      select: { id: true, status: true, requestedAt: true },
    });
  });
}

export async function getSuperAdminMerchantPayouts() {
  await requireSuperAdminPageUser("/super-admin/payments/merchant-payouts");
  return prisma.merchantPayout.findMany({
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      destinationName: true,
      destinationType: true,
      destinationProvider: true,
      destinationNumber: true,
      transactionReference: true,
      reviewNote: true,
      requestedAt: true,
      processedAt: true,
      merchant: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
    take: 200,
  });
}

export async function reviewMerchantPayout(
  actorId: string,
  payoutId: string,
  decision: MerchantPayoutReview,
) {
  await requireSuperAdminPageUser("/super-admin/payments/merchant-payouts");
  return prisma.$transaction(async (transaction) => {
    const rows = await transaction.$queryRaw<
      { merchantId: string; status: MerchantPayoutStatus }[]
    >(
      Prisma.sql`
        SELECT "merchantId", "status"
        FROM "MerchantPayout"
        WHERE "id" = ${payoutId}
        FOR UPDATE
      `,
    );
    if (!rows.length) return null;
    if (rows[0].status !== MerchantPayoutStatus.requested) {
      throw new MerchantPayoutConflictError();
    }
    if (decision.action === "paid") {
      await transaction.$queryRaw(
        Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${rows[0].merchantId} FOR UPDATE`,
      );
      const balance = await getBalance(transaction, rows[0].merchantId);
      if (!balance.reservationsCovered) {
        throw new MerchantPayoutNotAvailableError(
          "Current eligible earnings no longer cover this payout request",
        );
      }
    }
    return transaction.merchantPayout.update({
      where: { id: payoutId },
      data: {
        status:
          decision.action === "paid"
            ? MerchantPayoutStatus.paid
            : MerchantPayoutStatus.rejected,
        transactionReference:
          decision.action === "paid" ? decision.transactionReference : null,
        reviewNote: decision.action === "reject" ? decision.reason : null,
        reviewedById: actorId,
        processedAt: new Date(),
      },
      select: { id: true, status: true, processedAt: true },
    });
  });
}

export async function getSuperAdminFinancialChangeRequests() {
  await requireSuperAdminPageUser("/super-admin/merchants/financial-change-requests");
  return prisma.merchantFinancialChangeRequest.findMany({
    select: {
      id: true,
      accountName: true,
      bankName: true,
      bankBranch: true,
      bankAccountNumber: true,
      mobileMoneyProvider: true,
      mobileMoneyNumber: true,
      currency: true,
      status: true,
      reviewNote: true,
      requestedAt: true,
      reviewedAt: true,
      reviewedBy: { select: { name: true, email: true } },
      merchant: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
    take: 200,
  });
}

export async function reviewMerchantFinancialChangeRequest(
  actorId: string,
  requestId: string,
  decision: MerchantFinancialChangeReview,
) {
  await requireSuperAdminPageUser("/super-admin/merchants/financial-change-requests");
  return prisma.$transaction(async (transaction) => {
    const rows = await transaction.$queryRaw<
      { merchantId: string; status: MerchantFinancialChangeStatus }[]
    >(
      Prisma.sql`
        SELECT "merchantId", "status"
        FROM "MerchantFinancialChangeRequest"
        WHERE "id" = ${requestId}
        FOR UPDATE
      `,
    );
    const request = rows[0];
    if (!request) return null;
    if (request.status !== MerchantFinancialChangeStatus.pending) {
      throw new MerchantPayoutConflictError();
    }
    const fields = await transaction.merchantFinancialChangeRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: {
        accountName: true,
        bankName: true,
        bankBranch: true,
        bankAccountNumber: true,
        mobileMoneyProvider: true,
        mobileMoneyNumber: true,
        currency: true,
      },
    });
    const approved = decision.action === "approve";
    await transaction.merchantFinancialChangeRequest.update({
      where: { id: requestId },
      data: {
        status: approved
          ? MerchantFinancialChangeStatus.approved
          : MerchantFinancialChangeStatus.rejected,
        reviewNote: approved ? null : decision.reason,
        reviewedById: actorId,
        reviewedAt: new Date(),
      },
    });
    if (approved) {
      await transaction.merchantFinancialProfile.upsert({
        where: { merchantId: request.merchantId },
        create: {
          merchantId: request.merchantId,
          ...fields,
          isVerified: true,
          verifiedById: actorId,
          verifiedAt: new Date(),
        },
        update: {
          ...fields,
          isVerified: true,
          verifiedById: actorId,
          verifiedAt: new Date(),
        },
      });
    }
    return { id: requestId, status: approved ? "approved" : "rejected" };
  });
}
