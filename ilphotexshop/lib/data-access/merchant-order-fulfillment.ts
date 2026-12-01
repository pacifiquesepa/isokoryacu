import "server-only";

import {
  MerchantFulfillmentEventType,
  MerchantFulfillmentStatus,
  OrderPaymentProofStatus,
  OrderStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAggregatedOrderStatus } from "@/lib/merchant-order-fulfillment";
import { enqueueOrderNotifications } from "@/lib/data-access/order-notifications";
import {
  InsufficientProductStockError,
  recordOrderSale,
} from "@/lib/data-access/inventory";

type FulfillmentInput = {
  status: MerchantFulfillmentStatus;
  carrier?: string;
  trackingNumber?: string;
  notes?: string;
};

const fulfillmentTransitions: Record<
  MerchantFulfillmentStatus,
  readonly MerchantFulfillmentStatus[]
> = {
  pending: [MerchantFulfillmentStatus.confirmed, MerchantFulfillmentStatus.cancelled],
  confirmed: [MerchantFulfillmentStatus.processing],
  processing: [MerchantFulfillmentStatus.ready_for_delivery],
  ready_for_delivery: [MerchantFulfillmentStatus.shipped],
  shipped: [MerchantFulfillmentStatus.delivered],
  delivered: [],
  cancelled: [],
};

const eventTypeByStatus: Record<
  MerchantFulfillmentStatus,
  MerchantFulfillmentEventType
> = {
  pending: MerchantFulfillmentEventType.order_placed,
  confirmed: MerchantFulfillmentEventType.confirmed,
  processing: MerchantFulfillmentEventType.processing,
  ready_for_delivery: MerchantFulfillmentEventType.ready_for_delivery,
  shipped: MerchantFulfillmentEventType.shipped,
  delivered: MerchantFulfillmentEventType.delivered,
  cancelled: MerchantFulfillmentEventType.cancelled,
};

export class MerchantFulfillmentConflictError extends Error {
  constructor(message = "This fulfillment transition is not allowed") {
    super(message);
    this.name = "MerchantFulfillmentConflictError";
  }
}

export class MerchantFulfillmentPaymentConflictError extends Error {
  constructor(message = "Resolve the payment receipt before changing this order") {
    super(message);
    this.name = "MerchantFulfillmentPaymentConflictError";
  }
}

export async function updateMerchantOrderFulfillment(
  sellerId: string,
  orderId: string,
  actorId: string,
  input: FulfillmentInput,
) {
  return prisma.$transaction(
    async (transaction) => {
      const orderRows = await transaction.$queryRaw<
        { id: string; status: OrderStatus }[]
      >(
        Prisma.sql`
          SELECT "id", "status"
          FROM "Order"
          WHERE "id" = ${orderId}
          FOR UPDATE
        `,
      );
      const orderState = orderRows[0];
      if (!orderState) return null;

      const order = await transaction.order.findFirst({
        where: { id: orderId, items: { some: { sellerId } } },
        select: {
          status: true,
          subtotal: true,
          items: {
            select: {
              id: true,
              sellerId: true,
              productId: true,
              productName: true,
              quantity: true,
              lineTotal: true,
            },
          },
        },
      });
      if (!order) return null;

      const sellerIds = [
        ...new Set(
          order.items
            .map((item) => item.sellerId)
            .filter((id): id is string => Boolean(id)),
        ),
      ];
      await transaction.merchantOrderFulfillment.createMany({
        data: sellerIds.map((id) => ({ orderId, sellerId: id })),
        skipDuplicates: true,
      });

      const fulfillment = await transaction.merchantOrderFulfillment.findUnique({
        where: { orderId_sellerId: { orderId, sellerId } },
      });
      if (!fulfillment) return null;
      if (
        !fulfillmentTransitions[fulfillment.status].includes(input.status)
      ) {
        throw new MerchantFulfillmentConflictError();
      }

      if (input.status === MerchantFulfillmentStatus.confirmed) {
        if (
          orderState.status === OrderStatus.cancelled ||
          orderState.status === OrderStatus.fulfilled ||
          orderState.status === OrderStatus.shipped ||
          orderState.status === OrderStatus.delivered
        ) {
          throw new MerchantFulfillmentConflictError();
        }
        if (orderState.status === OrderStatus.pending) {
          const pendingProof = await transaction.orderPaymentProof.findFirst({
            where: {
              orderId,
              status: OrderPaymentProofStatus.pending,
            },
            select: { id: true },
          });
          if (pendingProof) {
            throw new MerchantFulfillmentPaymentConflictError(
              "Review the pending payment receipt before confirming this order",
            );
          }
          const approvedProof =
            await transaction.orderPaymentProof.findFirst({
              where: {
                orderId,
                status: OrderPaymentProofStatus.approved,
              },
              select: { id: true },
            });
          if (!approvedProof) {
            const cancelledFulfillments =
              await transaction.merchantOrderFulfillment.findMany({
                where: {
                  orderId,
                  status: MerchantFulfillmentStatus.cancelled,
                },
                select: { sellerId: true },
              });
            const cancelledSellerIds = new Set(
              cancelledFulfillments.map((item) => item.sellerId),
            );
            const activeItems = order.items.filter(
              (item) =>
                !item.sellerId || !cancelledSellerIds.has(item.sellerId),
            );
            try {
              await recordOrderSale(
                transaction,
                orderId,
                activeItems,
                sellerId,
              );
            } catch (error) {
              if (error instanceof InsufficientProductStockError) {
                throw new MerchantFulfillmentConflictError(
                  "Some products no longer have enough stock to confirm this order",
                );
              }
              throw error;
            }
          }
        }
      }

      if (input.status === MerchantFulfillmentStatus.cancelled) {
        if (orderState.status !== OrderStatus.pending) {
          throw new MerchantFulfillmentConflictError(
            "A merchant can only cancel an order before fulfillment begins",
          );
        }
        const unresolvedProof =
          await transaction.orderPaymentProof.findFirst({
            where: {
              orderId,
              status: {
                in: [
                  OrderPaymentProofStatus.pending,
                  OrderPaymentProofStatus.approved,
                ],
              },
            },
            select: { id: true },
          });
        if (unresolvedProof) {
          throw new MerchantFulfillmentPaymentConflictError();
        }
        const cancelledItemSubtotal = order.items
          .filter((item) => item.sellerId === sellerId)
          .reduce((sum, item) => sum + item.lineTotal, 0);
        await transaction.order.update({
          where: { id: orderId },
          data: {
            subtotal: Math.max(0, order.subtotal - cancelledItemSubtotal),
          },
        });
      }

      const now = new Date();
      const updatedFulfillment =
        await transaction.merchantOrderFulfillment.update({
          where: { id: fulfillment.id },
          data: {
            status: input.status,
            ...(input.status === MerchantFulfillmentStatus.shipped
              ? {
                  carrier: input.carrier,
                  trackingNumber: input.trackingNumber,
                  shippedAt: now,
                  notes: input.notes ?? null,
                }
              : {}),
            ...(input.status === MerchantFulfillmentStatus.delivered
              ? { deliveredAt: now, ...(input.notes ? { notes: input.notes } : {}) }
              : {}),
          },
          select: {
            id: true,
            status: true,
            carrier: true,
            trackingNumber: true,
            shippedAt: true,
            deliveredAt: true,
            notes: true,
            updatedAt: true,
          },
        });
      await transaction.merchantOrderFulfillmentEvent.create({
        data: {
          fulfillmentId: fulfillment.id,
          actorId,
          eventType: eventTypeByStatus[input.status],
          ...(input.notes ? { note: input.notes } : {}),
        },
      });

      const allFulfillments =
        await transaction.merchantOrderFulfillment.findMany({
          where: { orderId },
          select: { status: true },
        });
      const allItemsHaveSellers = order.items.every((item) => item.sellerId);
      const nextOrderStatus = getAggregatedOrderStatus(
        orderState.status,
        input.status,
        allFulfillments.map((item) => item.status),
        allItemsHaveSellers,
      );

      if (nextOrderStatus) {
        await transaction.order.update({
          where: { id: orderId },
          data: { status: nextOrderStatus },
        });
        await enqueueOrderNotifications(
          transaction,
          orderId,
          nextOrderStatus,
        );
      }

      return {
        fulfillment: updatedFulfillment,
        orderStatus: nextOrderStatus ?? orderState.status,
        orderStatusChanged: Boolean(nextOrderStatus),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  ).catch((error: unknown) => {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new MerchantFulfillmentConflictError(
        "Another order update happened at the same time. Refresh and try again",
      );
    }
    throw error;
  });
}

export async function confirmCustomerOrderDelivery(
  customerId: string,
  orderId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const orders = await transaction.$queryRaw<
      { status: OrderStatus }[]
    >(
      Prisma.sql`
        SELECT "status"
        FROM "Order"
        WHERE "id" = ${orderId} AND "customerId" = ${customerId}
        FOR UPDATE
      `,
    );
    if (!orders[0]) return null;
    if (orders[0].status === OrderStatus.fulfilled) {
      return { id: orderId, status: OrderStatus.fulfilled, changed: false };
    }
    if (orders[0].status !== OrderStatus.delivered) {
      throw new MerchantFulfillmentConflictError(
        "You can confirm receipt after the order is marked delivered",
      );
    }
    const updated = await transaction.order.updateMany({
      where: {
        id: orderId,
        customerId,
        status: OrderStatus.delivered,
      },
      data: { status: OrderStatus.fulfilled },
    });
    if (updated.count !== 1) {
      throw new MerchantFulfillmentConflictError();
    }
    await enqueueOrderNotifications(
      transaction,
      orderId,
      OrderStatus.fulfilled,
    );
    const fulfillments =
      await transaction.merchantOrderFulfillment.findMany({
        where: { orderId },
        select: { id: true },
      });
    if (fulfillments.length) {
      await transaction.merchantOrderFulfillmentEvent.createMany({
        data: fulfillments.map((fulfillment) => ({
          fulfillmentId: fulfillment.id,
          eventType: MerchantFulfillmentEventType.customer_confirmed,
          note: "Customer confirmed receipt",
        })),
      });
    }
    return { id: orderId, status: OrderStatus.fulfilled, changed: true };
  });
}
