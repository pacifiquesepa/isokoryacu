import "server-only";

import { createHash, randomUUID } from "node:crypto";
import {
  MerchantFulfillmentEventType,
  MerchantFulfillmentStatus,
  OrderPaymentProofStatus,
  OrderStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { defaultDeliverySettings } from "@/lib/data-access/delivery-settings";
import { enqueueOrderNotifications } from "@/lib/data-access/order-notifications";
import { getCommissionBreakdown } from "@/lib/commerce/pricing";
import { getMerchantSubOrdersByOrderIds } from "@/lib/data-access/merchant-suborders";
import { getCustomerOrderWhere } from "@/lib/customer-order-filters";
import { getPaymentSystemSettings } from "@/lib/data-access/super-admin-settings";
import { getTaxSystemSettings } from "@/lib/data-access/super-admin-settings";
import { getCampaignConversionValue } from "@/lib/marketing/campaign-conversion-value";
import {
  InsufficientProductStockError,
  recordOrderSale,
  reverseOrderSale,
} from "@/lib/data-access/inventory";
import type {
  CreateOrderInput,
  ListOrdersQuery,
  ListCustomerOrdersQuery,
} from "@/lib/validation/orders";

const orderItemFields = {
  id: true,
  productId: true,
  productName: true,
  productImage: true,
  sellerName: true,
  unitPrice: true,
  quantity: true,
  lineTotal: true,
} as const;

const customerOrderFields = {
  id: true,
  status: true,
  fulfillmentMethod: true,
  paymentMode: true,
  cashCollectedAt: true,
  deliveryZone: true,
  deliveryFee: true,
  deliveryEta: true,
  pickupLocation: true,
  deliveryName: true,
  deliveryPhone: true,
  deliveryAddress: true,
  subtotal: true,
  taxRateBasisPoints: true,
  taxAmount: true,
  currency: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: orderItemFields,
    orderBy: { createdAt: "asc" as const },
  },
  paymentProofs: {
    select: {
      id: true,
      method: true,
      amount: true,
      currency: true,
      status: true,
      transactionReference: true,
      documentName: true,
      reviewReason: true,
      createdAt: true,
      reviewedAt: true,
    },
    orderBy: { createdAt: "desc" as const },
  },
  merchantFulfillments: {
    select: {
      sellerId: true,
      status: true,
    },
    orderBy: { createdAt: "asc" as const },
  },
} as const;

const customerOrderDetailFields = {
  ...customerOrderFields,
  refunds: {
    select: {
      id: true,
      amount: true,
      currency: true,
      reason: true,
      status: true,
      createdAt: true,
      reviewedAt: true,
      refundedAt: true,
    },
    orderBy: { createdAt: "desc" as const },
  },
  items: {
    select: { ...orderItemFields, sellerId: true },
    orderBy: { createdAt: "asc" as const },
  },
  merchantFulfillments: {
    select: {
      sellerId: true,
      status: true,
      carrier: true,
      trackingNumber: true,
      shippedAt: true,
      deliveredAt: true,
      notes: true,
    },
    orderBy: { createdAt: "asc" as const },
  },
  shipments: {
    select: {
      id: true,
      carrier: true,
      trackingNumber: true,
      status: true,
      shippedAt: true,
      deliveredAt: true,
      notes: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" as const },
  },
  notifications: {
    where: { channel: "in_app" as const },
    select: {
      id: true,
      title: true,
      body: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" as const },
  },
} as const;

const customerOrderListFields = {
  ...customerOrderFields,
  refunds: {
    select: {
      status: true,
    },
    orderBy: { createdAt: "desc" as const },
    take: 1,
  },
} as const;

const adminOrderFields = {
  ...customerOrderFields,
  paymentProofs: false,
  customer: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;

const idempotentOrderFields = {
  ...customerOrderFields,
  requestHash: true,
} as const;

const allowedTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: ["fulfilled"],
  fulfilled: [],
  cancelled: [],
};

const maxOrderSubtotal = 2_147_483_647;

export class OrderInventoryUnavailableError extends Error {
  constructor() {
    super("One or more products are unavailable or have insufficient stock");
    this.name = "OrderInventoryUnavailableError";
  }
}

export class QuoteRequiredProductOrderError extends Error {
  constructor() {
    super("A price quote is required before ordering this product");
    this.name = "QuoteRequiredProductOrderError";
  }
}

export class OrderSubtotalTooLargeError extends Error {
  constructor() {
    super("Order subtotal exceeds the supported amount");
    this.name = "OrderSubtotalTooLargeError";
  }
}

export class IdempotencyKeyReuseError extends Error {
  constructor() {
    super("Idempotency key was already used for a different order");
    this.name = "IdempotencyKeyReuseError";
  }
}

export class OrderStatusConflictError extends Error {
  constructor() {
    super("Order status cannot be changed to the requested state");
    this.name = "OrderStatusConflictError";
  }
}

export class OrderPaymentProofConflictError extends OrderStatusConflictError {
  constructor(
    message = "An order with a payment proof awaiting review or approved cannot be cancelled",
  ) {
    super();
    this.message = message;
    this.name = "OrderPaymentProofConflictError";
  }
}

export class CashCollectionConflictError extends Error {
  constructor() {
    super("Cash collection can only be recorded once for an active cash-on-delivery order");
    this.name = "CashCollectionConflictError";
  }
}

function isPrismaError(
  error: unknown,
  code: "P2002" | "P2034",
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function hashOrderInput(input: CreateOrderInput) {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

async function findExistingOrder(
  customerId: string,
  idempotencyKey: string,
  requestHash: string,
) {
  const existing = await prisma.order.findUnique({
    where: {
      customerId_idempotencyKey: { customerId, idempotencyKey },
    },
    select: idempotentOrderFields,
  });
  if (!existing) return null;
  const { requestHash: storedHash, ...order } = existing;
  if (storedHash !== requestHash) {
    throw new IdempotencyKeyReuseError();
  }

  const merchantSubOrders = (
    await getMerchantSubOrdersByOrderIds([order.id])
  ).get(order.id) ?? [];
  return {
    order: { ...order, merchantSubOrders },
    replayed: true,
    campaignConversionRecorded: false,
  };
}

export async function createCustomerOrder(
  customerId: string,
  idempotencyKey: string,
  input: CreateOrderInput,
  attributedCampaignId?: string,
) {
  const requestHash = hashOrderInput(input);
  const paymentSettings = await getPaymentSystemSettings();
  const taxSettings = await getTaxSystemSettings();
  const existing = await findExistingOrder(
    customerId,
    idempotencyKey,
    requestHash,
  );
  if (existing) return existing;

  try {
    const order = await prisma.$transaction(
      async (transaction) => {
        const duplicate = await transaction.order.findUnique({
          where: {
            customerId_idempotencyKey: { customerId, idempotencyKey },
          },
          select: idempotentOrderFields,
        });
        if (duplicate) {
          const { requestHash: storedHash, ...previousOrder } = duplicate;
          if (storedHash !== requestHash) {
            throw new IdempotencyKeyReuseError();
          }
          return {
            order: previousOrder,
            replayed: true,
            campaignConversionRecorded: false,
          };
        }

        const products = await transaction.product.findMany({
          where: {
            id: { in: input.items.map((item) => item.productId) },
            isPublished: true,
          },
          select: {
            id: true,
            name: true,
            image: true,
            seller: true,
            ownerId: true,
            price: true,
            minimumPrice: true,
            maximumPrice: true,
            stockQuantity: true,
            updatedAt: true,
            categoryInfo: { select: { commissionBasisPoints: true } },
            subcategory: { select: { commissionBasisPoints: true } },
          },
        });
        if (products.length !== input.items.length) {
          throw new OrderInventoryUnavailableError();
        }
        if (
          products.some(
            (product) =>
              product.minimumPrice !== null ||
              product.maximumPrice !== null,
          )
        ) {
          throw new QuoteRequiredProductOrderError();
        }

        const productsById = new Map(products.map((product) => [product.id, product]));
        const pricingByProduct = new Map(
          products.map((product) => [
            product.id,
            getCommissionBreakdown(
              product.price,
              product.categoryInfo.commissionBasisPoints,
              product.subcategory?.commissionBasisPoints ?? null,
              paymentSettings.platformCommissionBasisPoints,
            ),
          ]),
        );
        const subtotal = input.items.reduce((total, item) => {
          const product = productsById.get(item.productId);
          if (!product || product.stockQuantity < item.quantity) {
            throw new OrderInventoryUnavailableError();
          }
          const pricing = pricingByProduct.get(product.id);
          if (!pricing) throw new OrderInventoryUnavailableError();
          return total + pricing.customerPrice * item.quantity;
        }, 0);
        if (!Number.isSafeInteger(subtotal) || subtotal > maxOrderSubtotal) {
          throw new OrderSubtotalTooLargeError();
        }
        const deliverySettings =
          input.fulfillmentMethod === "delivery"
            ? await transaction.deliverySettings.findUnique({
                where: { id: "default" },
                select: {
                  deliveryFeeRwf: true,
                  etaKigali: true,
                  etaOutsideKigali: true,
                  etaInternational: true,
                },
              })
            : null;
        const deliveryFee =
          input.fulfillmentMethod === "delivery"
            ? deliverySettings?.deliveryFeeRwf ??
              defaultDeliverySettings.deliveryFeeRwf
            : 0;
        const deliveryEta =
          input.fulfillmentMethod === "delivery"
            ? input.deliveryZone === "kigali"
              ? deliverySettings?.etaKigali ?? defaultDeliverySettings.etaKigali
              : input.deliveryZone === "international"
                ? deliverySettings?.etaInternational ??
                  defaultDeliverySettings.etaInternational
                : deliverySettings?.etaOutsideKigali ??
                  defaultDeliverySettings.etaOutsideKigali
            : null;
        if (subtotal + deliveryFee > maxOrderSubtotal) {
          throw new OrderSubtotalTooLargeError();
        }

        let discountAmount = 0;
        let couponId: string | null = null;
        if (input.couponCode) {
          const coupon = await transaction.coupon.findUnique({
            where: { code: input.couponCode },
            select: {
              id: true,
              merchantId: true,
              discountType: true,
              discountValue: true,
              minimumSubtotal: true,
              maximumDiscount: true,
              usageLimit: true,
              perUserLimit: true,
              startsAt: true,
              endsAt: true,
              status: true,
              _count: { select: { redemptions: true } },
            },
          });
          const now = new Date();
          if (
            !coupon ||
            coupon.status === "cancelled" ||
            coupon.status === "ended" ||
            coupon.status !== "active" ||
            coupon.startsAt > now ||
            coupon.endsAt < now
          ) {
            throw new Error("Coupon is invalid or not active");
          }
          if (
            coupon.merchantId &&
            products.some((product) => product.ownerId !== coupon.merchantId)
          ) {
            throw new Error("Coupon is not valid for one or more products in this order");
          }
          const couponSubtotal = coupon.merchantId
            ? input.items.reduce((total, item) => {
                const product = productsById.get(item.productId);
                if (!product || product.ownerId !== coupon.merchantId) return total;
                const pricing = pricingByProduct.get(product.id);
                return total + (pricing?.customerPrice ?? 0) * item.quantity;
              }, 0)
            : subtotal;
          if (couponSubtotal < coupon.minimumSubtotal) {
            throw new Error("Coupon is invalid or not active");
          }
          if (coupon.usageLimit !== null && coupon._count.redemptions >= coupon.usageLimit) {
            throw new Error("Coupon usage limit has been reached");
          }
          const userRedemptions = await transaction.couponRedemption.count({
            where: { couponId: coupon.id, userId: customerId },
          });
          if (userRedemptions >= coupon.perUserLimit) {
            throw new Error("Coupon usage limit for this account has been reached");
          }
          discountAmount =
            coupon.discountType === "percentage"
              ? Math.floor((couponSubtotal * coupon.discountValue) / 100)
              : coupon.discountValue;
          if (coupon.maximumDiscount !== null) {
            discountAmount = Math.min(discountAmount, coupon.maximumDiscount);
          }
          discountAmount = Math.min(discountAmount, couponSubtotal);
          couponId = coupon.id;
        }
        const taxableBase = Math.max(subtotal - discountAmount, 0);
        const taxRateBasisPoints = taxSettings.taxEnabled
          ? taxSettings.taxRateBasisPoints
          : 0;
        const taxAmount =
          taxRateBasisPoints > 0
            ? taxSettings.taxInclusivePricing
              ? Math.round(
                  taxableBase -
                    taxableBase /
                      (1 + taxRateBasisPoints / 10_000),
                )
              : Math.round(
                  (taxableBase * taxRateBasisPoints) / 10_000,
                )
            : 0;
        if (
          subtotal + deliveryFee + (taxSettings.taxInclusivePricing ? 0 : taxAmount) >
          maxOrderSubtotal
        ) {
          throw new OrderSubtotalTooLargeError();
        }
        const fulfillmentSellerIds = [
          ...new Set(
            input.items
              .map((item) => productsById.get(item.productId)?.ownerId)
              .filter((sellerId): sellerId is string => Boolean(sellerId)),
          ),
        ];
        const createdOrder = await transaction.order.create({
          data: {
            customerId,
            idempotencyKey,
            requestHash,
            fulfillmentMethod: input.fulfillmentMethod,
            paymentMode: input.paymentMode,
            deliveryZone: input.deliveryZone ?? null,
            deliveryFee,
            deliveryEta,
            notifyByEmail: input.notifyByEmail,
            notifyByWhatsapp: input.notifyByWhatsapp,
            notificationLanguage: input.notificationLanguage,
            pickupLocation: input.pickupLocation ?? null,
            deliveryLatitude: input.deliveryLatitude ?? null,
            deliveryLongitude: input.deliveryLongitude ?? null,
            deliveryName: input.deliveryName,
            deliveryPhone: input.deliveryPhone,
            deliveryAddress: input.deliveryAddress,
            subtotal,
            taxRateBasisPoints,
            taxAmount,
            merchantFulfillments: {
              create: fulfillmentSellerIds.map((sellerId) => ({
                sellerId,
                events: {
                  create: {
                    eventType: MerchantFulfillmentEventType.order_placed,
                    note: "Order placed",
                  },
                },
              })),
            },
            items: {
              create: input.items.map((item) => {
                const product = productsById.get(item.productId);
                if (!product) throw new OrderInventoryUnavailableError();
                const pricing = pricingByProduct.get(product.id);
                if (!pricing) throw new OrderInventoryUnavailableError();

                return {
                  productId: product.id,
                  sellerId: product.ownerId,
                  productName: product.name,
                  productImage: product.image,
                  sellerName: product.seller,
                  unitPrice: pricing.customerPrice,
                  quantity: item.quantity,
                  lineTotal: pricing.customerPrice * item.quantity,
                  merchantUnitPrice: pricing.basePrice,
                  platformCommissionUnit: pricing.commissionAmount,
                  merchantLineTotal: pricing.basePrice * item.quantity,
                  platformCommissionTotal:
                    pricing.commissionAmount * item.quantity,
                };
              }),
            },
          },
          select: customerOrderFields,
        });
        for (const sellerId of fulfillmentSellerIds) {
          const subOrderId = `sub_${randomUUID().replace(/-/g, "")}`;
          const sellerSubtotal = input.items.reduce((total, item) => {
            const product = productsById.get(item.productId);
            const pricing = pricingByProduct.get(item.productId);
            if (!product || !pricing) {
              throw new OrderInventoryUnavailableError();
            }
            return product.ownerId === sellerId
              ? total + pricing.customerPrice * item.quantity
              : total;
          }, 0);

          await transaction.$executeRaw(
            Prisma.sql`
              INSERT INTO "MerchantSubOrder"
                ("id", "orderId", "sellerId", "subtotal", "createdAt")
              VALUES
                (${subOrderId}, ${createdOrder.id}, ${sellerId}, ${sellerSubtotal}, CURRENT_TIMESTAMP)
            `,
          );
          const linkedItems = await transaction.$executeRaw(
            Prisma.sql`
              UPDATE "OrderItem"
              SET "subOrderId" = ${subOrderId}
              WHERE "orderId" = ${createdOrder.id}
                AND "sellerId" = ${sellerId}
            `,
          );
          const linkedFulfillments = await transaction.$executeRaw(
            Prisma.sql`
              UPDATE "MerchantOrderFulfillment"
              SET "subOrderId" = ${subOrderId}
              WHERE "orderId" = ${createdOrder.id}
                AND "sellerId" = ${sellerId}
            `,
          );
          if (linkedItems < 1 || linkedFulfillments !== 1) {
            throw new Error("Merchant sub-order items could not be linked.");
          }
        }
        let campaignConversionRecorded = false;
        if (attributedCampaignId && fulfillmentSellerIds.length) {
          const now = new Date();
          const campaign = await transaction.marketingCampaign.findFirst({
            where: {
              id: attributedCampaignId,
              merchantId: { in: fulfillmentSellerIds },
              status: "active",
              startsAt: { lte: now },
              endsAt: { gte: now },
            },
            select: { id: true, merchantId: true },
          });
          if (campaign?.merchantId) {
            const attributedItems = input.items.map((item) => {
              const product = productsById.get(item.productId);
              const pricing = pricingByProduct.get(item.productId);
              if (!product || !pricing) {
                throw new OrderInventoryUnavailableError();
              }
              return {
                sellerId: product.ownerId,
                amount: pricing.customerPrice * item.quantity,
              };
            });
            const conversionValue = getCampaignConversionValue(
              attributedItems,
              campaign.merchantId,
            );
            await transaction.marketingCampaignEvent.create({
              data: {
                campaignId: campaign.id,
                type: "conversion",
                userId: customerId,
                orderId: createdOrder.id,
                amount: conversionValue,
                currency: createdOrder.currency,
              },
            });
            campaignConversionRecorded = true;
          }
        }
        if (couponId && discountAmount > 0) {
          await transaction.couponRedemption.create({
            data: {
              couponId,
              userId: customerId,
              orderId: createdOrder.id,
              discountAmount,
              currency: createdOrder.currency,
            },
          });
        }
        if (input.cartSessionId) {
          await transaction.productEngagementEvent.updateMany({
            where: {
              cartSessionId: input.cartSessionId,
              eventType: "cart_add",
              orderId: null,
              productId: { in: input.items.map((item) => item.productId) },
            },
            data: { orderId: createdOrder.id },
          });
        }
        await enqueueOrderNotifications(transaction, createdOrder.id, "placed");
        return {
          order: createdOrder,
          replayed: false,
          campaignConversionRecorded,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    const merchantSubOrders = (
      await getMerchantSubOrdersByOrderIds([order.order.id])
    ).get(order.order.id) ?? [];
    return {
      ...order,
      order: { ...order.order, merchantSubOrders },
    };
  } catch (error) {
    if (isPrismaError(error, "P2002")) {
      const duplicate = await findExistingOrder(
        customerId,
        idempotencyKey,
        requestHash,
      );
      if (duplicate) return duplicate;
    }
    if (isPrismaError(error, "P2034")) {
      const duplicate = await findExistingOrder(
        customerId,
        idempotencyKey,
        requestHash,
      );
      if (duplicate) return duplicate;
      throw new OrderInventoryUnavailableError();
    }
    throw error;
  }
}

export async function getCustomerOrders(
  customerId: string,
  query: ListCustomerOrdersQuery | ListOrdersQuery,
) {
  const where = getCustomerOrderWhere(customerId, query.status);
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: customerOrderListFields,
      orderBy: { createdAt: "desc" },
      take: query.limit,
      skip: query.offset,
    }),
    prisma.order.count({ where }),
  ]);
  const merchantSubOrders = await getMerchantSubOrdersByOrderIds(
    orders.map((order) => order.id),
  );
  return {
    orders: orders.map((order) => ({
      ...order,
      merchantSubOrders: merchantSubOrders.get(order.id) ?? [],
    })),
    total,
  };
}

export async function getCustomerRefundRequests(
  customerId: string,
  limit: number,
  offset: number,
) {
  const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
  const safeOffset = Math.max(0, Math.min(10_000, Math.trunc(offset)));
  const where = {
    requestedById: customerId,
    order: { customerId },
  };
  const [requests, total] = await prisma.$transaction([
    prisma.orderRefund.findMany({
      where,
      select: {
        id: true,
        orderId: true,
        amount: true,
        currency: true,
        reason: true,
        status: true,
        createdAt: true,
        reviewedAt: true,
        refundedAt: true,
        order: {
          select: {
            status: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: safeLimit,
      skip: safeOffset,
    }),
    prisma.orderRefund.count({ where }),
  ]);
  return { requests, total };
}

export async function getCustomerDashboardSummary(customerId: string) {
  const monthRangeStart = new Date();
  monthRangeStart.setUTCDate(1);
  monthRangeStart.setUTCHours(0, 0, 0, 0);
  monthRangeStart.setUTCMonth(monthRangeStart.getUTCMonth() - 5);
  const [
    statusCounts,
    recentOrders,
    monthlyOrders,
    wishlistItems,
    paymentProofCounts,
    ordersAwaitingReceipt,
    ordersAwaitingCash,
    collectedCashOrders,
    totalSpent,
    monthlySpending,
    monthlyShoppingActivity,
  ] = await prisma.$transaction([
    prisma.order.groupBy({
      by: ["status"],
      where: { customerId },
      orderBy: { status: "asc" },
      _count: { _all: true },
    }),
    prisma.order.findMany({
      where: { customerId },
      select: {
        id: true,
        status: true,
        fulfillmentMethod: true,
        subtotal: true,
        deliveryFee: true,
        currency: true,
        createdAt: true,
        items: {
          select: { id: true, productName: true, quantity: true },
          orderBy: { createdAt: "asc" },
          take: 2,
        },
        _count: { select: { items: true } },
        paymentProofs: {
          select: { status: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.$queryRaw<{ month: string; count: number }[]>(
      Prisma.sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS "month",
          COUNT(*)::int AS "count"
        FROM "Order"
        WHERE "customerId" = ${customerId}
          AND "createdAt" >= ${monthRangeStart}
        GROUP BY DATE_TRUNC('month', "createdAt")
        ORDER BY DATE_TRUNC('month', "createdAt") ASC
      `,
    ),
    prisma.productFavorite.count({
      where: { userId: customerId, product: { isPublished: true } },
    }),
    prisma.orderPaymentProof.groupBy({
      by: ["status"],
      where: { customerId },
      orderBy: { status: "asc" },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: {
        customerId,
        paymentMode: "receipt",
        status: { not: OrderStatus.cancelled },
        paymentProofs: { none: {} },
      },
    }),
    prisma.order.count({
      where: {
        customerId,
        paymentMode: "cash_on_delivery",
        status: { not: OrderStatus.cancelled },
        cashCollectedAt: null,
      },
    }),
    prisma.order.count({
      where: {
        customerId,
        paymentMode: "cash_on_delivery",
        cashCollectedAt: { not: null },
      },
    }),
    prisma.$queryRaw<{ currency: string; amount: string }[]>(
      Prisma.sql`
        WITH payment_movements AS (
          SELECT "currency", "amount"::bigint AS amount
          FROM "OrderPaymentProof"
          WHERE "customerId" = ${customerId}
            AND "status" = 'approved'
          UNION ALL
          SELECT "currency",
                 ("subtotal" + "deliveryFee" + "taxAmount")::bigint AS amount
          FROM "Order"
          WHERE "customerId" = ${customerId}
            AND "paymentMode" = 'cash_on_delivery'
            AND "cashCollectedAt" IS NOT NULL
          UNION ALL
          SELECT refund."currency", -(refund."amount"::bigint) AS amount
          FROM "OrderRefund" AS refund
          INNER JOIN "Order" AS customer_order
            ON customer_order."id" = refund."orderId"
          WHERE customer_order."customerId" = ${customerId}
            AND refund."status" = 'refunded'
        )
        SELECT "currency", GREATEST(SUM(amount), 0)::text AS amount
        FROM payment_movements
        GROUP BY "currency"
        ORDER BY "currency" ASC
      `,
    ),
    prisma.$queryRaw<{ month: string; currency: string; amount: string }[]>(
      Prisma.sql`
        WITH verified_payments AS (
          SELECT DATE_TRUNC('month', "reviewedAt") AS month,
                 "currency",
                 "amount"::bigint AS amount
          FROM "OrderPaymentProof"
          WHERE "customerId" = ${customerId}
            AND "status" = 'approved'
            AND "reviewedAt" >= ${monthRangeStart}
          UNION ALL
          SELECT DATE_TRUNC('month', "cashCollectedAt") AS month,
                 "currency",
                 ("subtotal" + "deliveryFee" + "taxAmount")::bigint AS amount
          FROM "Order"
          WHERE "customerId" = ${customerId}
            AND "paymentMode" = 'cash_on_delivery'
            AND "cashCollectedAt" >= ${monthRangeStart}
        )
        SELECT TO_CHAR(month, 'YYYY-MM') AS month,
               "currency",
               SUM(amount)::text AS amount
        FROM verified_payments
        GROUP BY month, "currency"
        ORDER BY month ASC, "currency" ASC
      `,
    ),
    prisma.$queryRaw<
      { month: string; views: number; cartAdds: number }[]
    >(
      Prisma.sql`
        WITH activity AS (
          SELECT DATE_TRUNC('month', "viewedAt") AS month,
                 COUNT(*)::int AS views,
                 0::int AS "cartAdds"
          FROM "ProductView"
          WHERE "viewerId" = ${customerId}
            AND "viewedAt" >= ${monthRangeStart}
          GROUP BY DATE_TRUNC('month', "viewedAt")
          UNION ALL
          SELECT DATE_TRUNC('month', "createdAt") AS month,
                 0::int AS views,
                 COUNT(*)::int AS "cartAdds"
          FROM "ProductEngagementEvent"
          WHERE "userId" = ${customerId}
            AND "eventType" = 'cart_add'
            AND "createdAt" >= ${monthRangeStart}
          GROUP BY DATE_TRUNC('month', "createdAt")
        )
        SELECT TO_CHAR(month, 'YYYY-MM') AS month,
               SUM(views)::int AS views,
               SUM("cartAdds")::int AS "cartAdds"
        FROM activity
        GROUP BY month
        ORDER BY month ASC
      `,
    ),
  ]);
  const countForEntry = (entry: (typeof statusCounts)[number]) =>
    typeof entry._count === "object" && entry._count !== null
      ? entry._count._all ?? 0
      : 0;
  const countForStatus = (status: OrderStatus) => {
    const entry = statusCounts.find((item) => item.status === status);
    return entry ? countForEntry(entry) : 0;
  };
  const countForProofStatus = (status: OrderPaymentProofStatus) => {
    const entry = paymentProofCounts.find((item) => item.status === status);
    return entry &&
      typeof entry._count === "object" &&
      entry._count !== null
      ? entry._count._all ?? 0
      : 0;
  };
  const pendingReceipts = countForProofStatus(OrderPaymentProofStatus.pending);
  const approvedReceipts = countForProofStatus(OrderPaymentProofStatus.approved);
  const rejectedReceipts = countForProofStatus(OrderPaymentProofStatus.rejected);

  return {
    totalOrders: statusCounts.reduce(
      (sum, entry) => sum + countForEntry(entry),
      0,
    ),
    pendingOrders: countForStatus(OrderStatus.pending),
    inProgressOrders: [
      OrderStatus.confirmed,
      OrderStatus.processing,
      OrderStatus.shipped,
    ].reduce((sum, status) => sum + countForStatus(status), 0),
    completedOrders:
      countForStatus(OrderStatus.delivered) +
      countForStatus(OrderStatus.fulfilled),
    wishlistItems,
    totalSpent,
    paymentOverview: {
      verified: approvedReceipts + collectedCashOrders,
      pending: pendingReceipts,
      awaitingPayment: ordersAwaitingReceipt + ordersAwaitingCash,
      rejected: rejectedReceipts,
    },
    statusBreakdown: statusCounts.map((entry) => ({
      status: entry.status,
      count: countForEntry(entry),
    })),
    monthlyOrders,
    monthlySpending,
    monthlyShoppingActivity,
    recentOrders,
  };
}

export async function getCustomerOrder(customerId: string, id: string) {
  const order = await prisma.order.findFirst({
    where: { id, customerId },
    select: customerOrderDetailFields,
  });
  if (!order) return null;
  const productIds = [
    ...new Set(
      order.items.flatMap((item) => (item.productId ? [item.productId] : [])),
    ),
  ];
  const reviews = productIds.length
    ? await prisma.productReview.findMany({
        where: { reviewerId: customerId, productId: { in: productIds } },
        select: { productId: true, rating: true, comment: true },
      })
    : [];
  const reviewsByProductId = new Map(
    reviews.map((review) => [review.productId, review]),
  );
  const items = order.items.map((item) => ({
    ...item,
    review: item.productId
      ? reviewsByProductId.get(item.productId) ?? null
      : null,
  }));
  const merchantSubOrders = (
    await getMerchantSubOrdersByOrderIds([order.id])
  ).get(order.id) ?? [];
  return {
    ...order,
    items,
    merchantSubOrders: merchantSubOrders.map((subOrder) => ({
      ...subOrder,
      items: items.filter((item) => item.sellerId === subOrder.sellerId),
    })),
  };
}

export async function cancelCustomerOrder(customerId: string, id: string) {
  try {
    return await prisma.$transaction(
      async (transaction) => {
        const orderRows = await transaction.$queryRaw<
          { status: OrderStatus }[]
        >(
          Prisma.sql`
            SELECT "status"
            FROM "Order"
            WHERE "id" = ${id} AND "customerId" = ${customerId}
            FOR UPDATE
          `,
        );
        const orderState = orderRows[0];
        if (!orderState) return null;
        const order = await transaction.order.findUnique({
          where: { id },
          select: {
            status: true,
            items: {
              select: {
                id: true,
                productId: true,
                productName: true,
                quantity: true,
              },
            },
          },
        });
        if (!order || orderState.status !== OrderStatus.pending) {
          throw new OrderStatusConflictError();
        }
        const approvedPayment = await transaction.orderPaymentProof.findFirst({
          where: {
            orderId: id,
            status: {
              in: [
                OrderPaymentProofStatus.pending,
                OrderPaymentProofStatus.approved,
              ],
            },
          },
          select: { id: true },
        });
        if (approvedPayment) throw new OrderPaymentProofConflictError();

        const updated = await transaction.order.updateMany({
          where: { id, customerId, status: OrderStatus.pending },
          data: { status: OrderStatus.cancelled },
        });
        if (updated.count !== 1) throw new OrderStatusConflictError();

        const affectedFulfillments =
          await transaction.merchantOrderFulfillment.findMany({
            where: {
              orderId: id,
              status: { not: MerchantFulfillmentStatus.cancelled },
            },
            select: { id: true },
          });
        await transaction.merchantOrderFulfillment.updateMany({
          where: {
            orderId: id,
            status: { not: MerchantFulfillmentStatus.cancelled },
          },
          data: { status: MerchantFulfillmentStatus.cancelled },
        });
        if (affectedFulfillments.length) {
          await transaction.merchantOrderFulfillmentEvent.createMany({
            data: affectedFulfillments.map((fulfillment) => ({
              fulfillmentId: fulfillment.id,
              eventType: MerchantFulfillmentEventType.cancelled,
              note: "Customer cancelled the order",
            })),
          });
        }
        await reverseOrderSale(transaction, id, order.items, customerId);
        await enqueueOrderNotifications(transaction, id, OrderStatus.cancelled);
        return transaction.order.findUnique({
          where: { id },
          select: customerOrderFields,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (isPrismaError(error, "P2034")) {
      throw new OrderStatusConflictError();
    }
    throw error;
  }
}

export async function getAdminOrders(query: ListOrdersQuery) {
  const where = query.status ? { status: query.status } : {};
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: adminOrderFields,
      orderBy: { createdAt: "desc" },
      take: query.limit,
      skip: query.offset,
    }),
    prisma.order.count({ where }),
  ]);
  return { orders, total };
}

export async function updateOrderStatusAsAdmin(
  id: string,
  nextStatus: OrderStatus,
  actorId?: string,
) {
  try {
    return await prisma.$transaction(
      async (transaction) => {
        const orderRows = await transaction.$queryRaw<
          { status: OrderStatus }[]
        >(
          Prisma.sql`
            SELECT "status"
            FROM "Order"
            WHERE "id" = ${id}
            FOR UPDATE
          `,
        );
        const orderState = orderRows[0];
        if (!orderState) return null;
        const order = await transaction.order.findUnique({
          where: { id },
          select: {
            status: true,
            items: {
              select: {
                id: true,
                productId: true,
                productName: true,
                quantity: true,
              },
            },
          },
        });
        if (!order) return null;
        if (orderState.status === nextStatus) {
          return transaction.order.findUnique({
            where: { id },
            select: adminOrderFields,
          });
        }

        if (nextStatus === OrderStatus.cancelled) {
          const approvedPayment = await transaction.orderPaymentProof.findFirst({
            where: {
              orderId: id,
              status: {
                in: [
                  OrderPaymentProofStatus.pending,
                  OrderPaymentProofStatus.approved,
                ],
              },
            },
            select: { id: true },
          });
          if (approvedPayment) throw new OrderPaymentProofConflictError();
        }
        if (nextStatus === OrderStatus.confirmed) {
          const pendingProof = await transaction.orderPaymentProof.findFirst({
            where: {
              orderId: id,
              status: OrderPaymentProofStatus.pending,
            },
            select: { id: true },
          });
          if (pendingProof) {
            throw new OrderPaymentProofConflictError(
              "Review or reject the pending payment proof before confirming the order",
            );
          }
        }

        if (!allowedTransitions[orderState.status].includes(nextStatus)) {
          throw new OrderStatusConflictError();
        }
        if (nextStatus === OrderStatus.confirmed) {
          const approvedPaymentProof = await transaction.orderPaymentProof.findFirst({
            where: {
              orderId: id,
              status: OrderPaymentProofStatus.approved,
            },
            select: { id: true },
          });
          if (!approvedPaymentProof) {
            try {
              await recordOrderSale(transaction, id, order.items, actorId ?? null);
            } catch (error) {
              if (error instanceof InsufficientProductStockError) {
                throw new OrderStatusConflictError();
              }
              throw error;
            }
          }
        }

        const updated = await transaction.order.updateMany({
          where: { id, status: orderState.status },
          data: { status: nextStatus },
        });
        if (updated.count !== 1) throw new OrderStatusConflictError();

        if (nextStatus === OrderStatus.cancelled) {
          await reverseOrderSale(transaction, id, order.items, actorId ?? null);
          const affectedFulfillments =
            await transaction.merchantOrderFulfillment.findMany({
              where: {
                orderId: id,
                status: { not: MerchantFulfillmentStatus.cancelled },
              },
              select: { id: true },
            });
          await transaction.merchantOrderFulfillment.updateMany({
            where: {
              orderId: id,
              status: { not: MerchantFulfillmentStatus.cancelled },
            },
            data: { status: MerchantFulfillmentStatus.cancelled },
          });
          if (affectedFulfillments.length) {
            await transaction.merchantOrderFulfillmentEvent.createMany({
              data: affectedFulfillments.map((fulfillment) => ({
                fulfillmentId: fulfillment.id,
                actorId: actorId ?? null,
                eventType: MerchantFulfillmentEventType.cancelled,
                note: "Order cancelled by an administrator",
              })),
            });
          }
        }

        await enqueueOrderNotifications(transaction, id, nextStatus);
        return transaction.order.findUnique({
          where: { id },
          select: adminOrderFields,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (isPrismaError(error, "P2034")) {
      throw new OrderStatusConflictError();
    }
    throw error;
  }
}

export async function recordOrderCashCollection(
  orderId: string,
  actorId: string,
  reference?: string,
) {
  return prisma.$transaction(async (transaction) => {
    const orders = await transaction.$queryRaw<
      {
        paymentMode: "receipt" | "cash_on_delivery" | null;
        status: OrderStatus;
        cashCollectedAt: Date | null;
      }[]
    >(
      Prisma.sql`
        SELECT "paymentMode", "status", "cashCollectedAt"
        FROM "Order"
        WHERE "id" = ${orderId}
        FOR UPDATE
      `,
    );
    const order = orders[0];
    if (!order) return null;
    if (
      order.paymentMode !== "cash_on_delivery" ||
      order.status === OrderStatus.cancelled ||
      order.cashCollectedAt
    ) {
      throw new CashCollectionConflictError();
    }
    return transaction.order.update({
      where: { id: orderId },
      data: {
        cashCollectedAt: new Date(),
        cashCollectedById: actorId,
        cashCollectionReference: reference ?? null,
      },
      select: {
        id: true,
        paymentMode: true,
        cashCollectedAt: true,
        cashCollectionReference: true,
      },
    });
  });
}
