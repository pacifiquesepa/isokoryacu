import "server-only";

import { OrderStatus, Prisma } from "@prisma/client";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { getCustomerRefundPolicyError } from "@/lib/customer-refund-policy";
import { userIdSchema } from "@/lib/validation/users";
import { enqueueOrderNotifications } from "@/lib/data-access/order-notifications";

export const SUPER_ADMIN_ORDERS_PAGE_SIZE = 20;

export type SuperAdminOrderStatus = "all" | Lowercase<`${OrderStatus}`>;

export async function getSuperAdminOrders(
  query: string,
  status: SuperAdminOrderStatus,
  page: number,
) {
  await requireSuperAdminPageUser("/super-admin/orders");

  const safePage = Math.max(1, Math.min(page, 500));
  const statusFilter =
    status === "all"
      ? {}
      : { status: status as OrderStatus };
  const searchFilter = query
    ? {
        OR: [
          { id: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { deliveryName: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { deliveryPhone: { contains: query, mode: Prisma.QueryMode.insensitive } },
          {
            customer: {
              OR: [
                { name: { contains: query, mode: Prisma.QueryMode.insensitive } },
                { email: { contains: query, mode: Prisma.QueryMode.insensitive } },
              ],
            },
          },
        ],
      }
    : {};
  const where = { ...statusFilter, ...searchFilter } satisfies Prisma.OrderWhereInput;
  const offset = (safePage - 1) * SUPER_ADMIN_ORDERS_PAGE_SIZE;

  const [
    rows,
    total,
    totalOrders,
    pendingOrders,
    confirmedOrders,
    fulfilledOrders,
    cancelledOrders,
    processingOrders,
    shippedOrders,
    deliveredOrders,
  ] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        status: true,
        subtotal: true,
        currency: true,
        deliveryName: true,
        deliveryPhone: true,
        deliveryAddress: true,
        createdAt: true,
        customer: { select: { id: true, name: true, email: true } },
        items: {
          select: {
            id: true,
            productName: true,
            quantity: true,
            lineTotal: true,
            sellerName: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SUPER_ADMIN_ORDERS_PAGE_SIZE,
      skip: offset,
    }),
    prisma.order.count({ where }),
    prisma.order.count(),
    prisma.order.count({ where: { status: OrderStatus.pending } }),
    prisma.order.count({ where: { status: OrderStatus.confirmed } }),
    prisma.order.count({ where: { status: OrderStatus.fulfilled } }),
    prisma.order.count({ where: { status: OrderStatus.cancelled } }),
    prisma.order.count({ where: { status: OrderStatus.processing } }),
    prisma.order.count({ where: { status: OrderStatus.shipped } }),
    prisma.order.count({ where: { status: OrderStatus.delivered } }),
  ]);

  return {
    rows,
    total,
    page: safePage,
    pageSize: SUPER_ADMIN_ORDERS_PAGE_SIZE,
    summary: {
      totalOrders,
      pendingOrders,
      confirmedOrders,
      fulfilledOrders,
      cancelledOrders,
      processingOrders,
      shippedOrders,
      deliveredOrders,
    },
  };
}

export async function createOrderShipment(
  orderId: string,
  input: { carrier: string; trackingNumber: string; status: "processing" | "shipped" | "delivered"; notes?: string },
) {
  await requireSuperAdminPageUser("/super-admin/orders");
  return prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!order) return null;
    const shipment = await transaction.orderShipment.create({
      data: {
        orderId,
        carrier: input.carrier,
        trackingNumber: input.trackingNumber,
        status: input.status,
        notes: input.notes,
        shippedAt:
          input.status === "shipped" || input.status === "delivered"
            ? new Date()
            : null,
        deliveredAt: input.status === "delivered" ? new Date() : null,
      },
    });
    await transaction.order.update({
      where: { id: orderId },
      data: { status: input.status },
    });
    await enqueueOrderNotifications(transaction, orderId, input.status);
    return shipment;
  });
}

export async function getSuperAdminRefunds(query: string, page: number) {
  await requireSuperAdminPageUser("/super-admin/orders/returns-refund-requests");
  const safePage = Math.max(1, Math.min(page, 500));
  const where = query
    ? { OR: [{ reason: { contains: query, mode: Prisma.QueryMode.insensitive } }, { orderId: { contains: query, mode: Prisma.QueryMode.insensitive } }] }
    : {};
  const [rows, total] = await prisma.$transaction([
    prisma.orderRefund.findMany({
      where,
      select: { id: true, orderId: true, amount: true, currency: true, reason: true, status: true, createdAt: true, refundedAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SUPER_ADMIN_ORDERS_PAGE_SIZE,
      skip: (safePage - 1) * SUPER_ADMIN_ORDERS_PAGE_SIZE,
    }),
    prisma.orderRefund.count({ where }),
  ]);
  return { rows, total, page: safePage, pageSize: SUPER_ADMIN_ORDERS_PAGE_SIZE };
}

export async function getSuperAdminRefundDetail(refundId: string) {
  await requireSuperAdminPageUser("/super-admin/orders/returns-refund-requests");
  const parsedId = userIdSchema.safeParse(refundId);
  if (!parsedId.success) return null;

  return prisma.orderRefund.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      orderId: true,
      amount: true,
      currency: true,
      reason: true,
      status: true,
      reviewedById: true,
      reviewedAt: true,
      refundedAt: true,
      createdAt: true,
      order: {
        select: {
          status: true,
          customer: { select: { name: true, email: true } },
        },
      },
    },
  });
}

export async function reviewOrderRefund(
  actorId: string,
  refundId: string,
  action: "approve" | "reject" | "refund" | "cancel",
) {
  await requireSuperAdminPageUser("/super-admin/orders/returns-refund-requests");
  const status =
    action === "approve" ? "approved" :
    action === "reject" ? "rejected" :
    action === "refund" ? "refunded" : "cancelled";
  const result = await prisma.orderRefund.updateMany({
    where: { id: refundId },
    data: {
      status,
      reviewedById: actorId,
      reviewedAt: new Date(),
      refundedAt: action === "refund" ? new Date() : null,
    },
  });
  return result.count === 1;
}

export async function getSuperAdminDisputes(
  query: string,
  page: number,
  status?: "open" | "under_review" | "resolved" | "closed",
) {
  await requireSuperAdminPageUser("/super-admin/orders/disputes");
  const safePage = Math.max(1, Math.min(page, 500));
  const statusWhere = status ? { status } : {};
  const searchWhere = query
    ? {
        OR: [
          { reason: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { resolution: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { orderId: { contains: query, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : {};
  const where = { ...statusWhere, ...searchWhere };
  const [rows, total] = await prisma.$transaction([
    prisma.orderDispute.findMany({
      where,
      select: { id: true, orderId: true, reason: true, resolution: true, status: true, createdAt: true, resolvedAt: true, closedAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SUPER_ADMIN_ORDERS_PAGE_SIZE,
      skip: (safePage - 1) * SUPER_ADMIN_ORDERS_PAGE_SIZE,
    }),
    prisma.orderDispute.count({ where }),
  ]);
  return { rows, total, page: safePage, pageSize: SUPER_ADMIN_ORDERS_PAGE_SIZE };
}

export async function getSuperAdminDisputeDetail(disputeId: string) {
  await requireSuperAdminPageUser("/super-admin/orders/disputes");
  const parsedId = userIdSchema.safeParse(disputeId);
  if (!parsedId.success) return null;

  return prisma.orderDispute.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      orderId: true,
      openedById: true,
      assignedToId: true,
      reason: true,
      resolution: true,
      status: true,
      resolvedAt: true,
      closedAt: true,
      createdAt: true,
      order: {
        select: {
          status: true,
          customer: { select: { name: true, email: true } },
        },
      },
    },
  });
}

export async function reviewOrderDispute(
  disputeId: string,
  action: "review" | "resolve" | "close",
  resolution?: string,
) {
  await requireSuperAdminPageUser("/super-admin/orders/disputes");
  const now = new Date();
  const result = await prisma.orderDispute.updateMany({
    where: { id: disputeId },
    data:
      action === "review"
        ? { status: "under_review" }
        : action === "resolve"
          ? { status: "resolved", resolution: resolution || null, resolvedAt: now }
          : { status: "closed", resolution: resolution || null, closedAt: now },
  });
  return result.count === 1;
}

export async function createOrderRefundRequest(
  customerId: string,
  orderId: string,
  input: { amount: number; currency: string; reason: string },
) {
  try {
    return await prisma.$transaction(
      async (transaction) => {
        const order = await transaction.order.findFirst({
          where: { id: orderId, customerId },
          select: {
            id: true,
            subtotal: true,
            deliveryFee: true,
            currency: true,
          },
        });
        if (!order) return null;
        const activeRequest = await transaction.orderRefund.findFirst({
          where: { orderId, status: { in: ["requested", "approved"] } },
          select: { id: true },
        });
        const refunded = await transaction.orderRefund.aggregate({
          where: { orderId, status: "refunded" },
          _sum: { amount: true },
        });
        const policyError = getCustomerRefundPolicyError({
          amount: input.amount,
          orderTotal: order.subtotal + order.deliveryFee,
          refundedAmount: refunded._sum.amount ?? 0,
          currencyMatches: input.currency === order.currency.trim(),
          hasActiveRequest: Boolean(activeRequest),
        });
        if (policyError) {
          throw new CustomerRefundRequestError(
            policyError.message,
            policyError.status,
          );
        }

        return transaction.orderRefund.create({
          data: {
            orderId,
            requestedById: customerId,
            amount: input.amount,
            currency: input.currency,
            reason: input.reason,
            status: "requested",
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new CustomerRefundRequestError(
        "The order refund status changed. Refresh the page and try again.",
        409,
      );
    }
    throw error;
  }
}

export class CustomerRefundRequestError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 409,
  ) {
    super(message);
    this.name = "CustomerRefundRequestError";
  }
}

export async function createOrderDisputeRequest(
  customerId: string,
  orderId: string,
  reason: string,
) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, customerId },
    select: { id: true },
  });
  if (!order) return null;
  const existing = await prisma.orderDispute.findFirst({
    where: { orderId, status: { in: ["open", "under_review"] } },
    select: { id: true },
  });
  if (existing) throw new Error("An active dispute already exists for this order");
  return prisma.orderDispute.create({
    data: { orderId, openedById: customerId, reason, status: "open" },
  });
}
