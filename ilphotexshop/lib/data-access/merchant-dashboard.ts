import "server-only";

import {
  MerchantFulfillmentStatus,
  MerchantKycStatus,
  MerchantPayoutStatus,
  OrderPaymentMode,
  OrderPaymentProofStatus,
  OrderStatus,
  Prisma,
  RefundStatus,
  UserRole,
} from "@prisma/client";
import { cacheLife } from "next/cache";
import type { User } from "@prisma/client";
import { AuthorizationDeniedError } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import {
  createAuditChanges,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";
import { getMerchantSubOrdersByOrderIds } from "@/lib/data-access/merchant-suborders";
import {
  getMerchantProductFilterWhere,
  type MerchantProductFilter,
} from "@/lib/data-access/merchant-product-filters";
import {
  productSpecificationSchema,
  type ListProductsQuery,
} from "@/lib/validation/products";

type MerchantActor = Pick<User, "id" | "name" | "email" | "role">;
export type MerchantOrderFilter =
  | MerchantFulfillmentStatus
  | "new"
  | "pending_confirmation"
  | "payment_verified"
  | "completed";

export type { MerchantProductFilter } from "@/lib/data-access/merchant-product-filters";

export type MerchantProductRow = {
  id: string;
  sku: string | null;
  name: string;
  category: string;
  image: string;
  price: number;
  minimumPrice: number | null;
  maximumPrice: number | null;
  stockQuantity: number;
  rating: number;
  reviewCount: number;
  isPublished: boolean;
  moderationStatus: string;
  scheduledAt: Date | null;
  scheduledTimezone: string | null;
  moderationReason: string | null;
  archivedAt: Date | null;
  createdAt: Date;
};

function assertMerchant(actor: MerchantActor) {
  if (actor.role !== "seller") throw new AuthorizationDeniedError();
}

const verifiedCompletedOrderSql = Prisma.sql`
  o."status" IN ('delivered', 'fulfilled')
  AND NOT EXISTS (
    SELECT 1
    FROM "OrderRefund" r
    WHERE r."orderId" = o."id"
      AND r."status" IN ('requested', 'approved', 'refunded')
  )
  AND (
    EXISTS (
      SELECT 1
      FROM "OrderPaymentProof" pp
      WHERE pp."orderId" = o."id" AND pp."status" = 'approved'
    )
    OR (
      o."paymentMode" = 'cash_on_delivery'
      AND o."cashCollectedAt" IS NOT NULL
    )
  )
`;

export async function getMerchantAnalyticsData(actor: MerchantActor) {
  assertMerchant(actor);
  const from = new Date();
  from.setUTCDate(from.getUTCDate() - 29);
  from.setUTCHours(0, 0, 0, 0);
  const until = new Date();
  until.setUTCHours(0, 0, 0, 0);
  until.setUTCDate(until.getUTCDate() + 1);
  const previousFrom = new Date(from);
  previousFrom.setUTCDate(previousFrom.getUTCDate() - 30);
  const abandonCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const eligibleOrderWhere: Prisma.OrderWhereInput = {
    status: { in: [OrderStatus.delivered, OrderStatus.fulfilled] },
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
  };
  const eligibleItemWhere: Prisma.OrderItemWhereInput = {
    sellerId: actor.id,
    order: {
      is: {
        ...eligibleOrderWhere,
        createdAt: { gte: from, lt: until },
      },
    },
  };

  const [
    orderItems,
    products,
    cancelledOrders,
    productViews,
    productReviews,
    favorites,
    wishlistEvents,
    cartMetrics,
    cartProducts,
    wishlistProducts,
    dailyTrends,
    trendingProducts,
  ] = await Promise.all([
    prisma.orderItem.findMany({
      where: eligibleItemWhere,
      select: {
        productId: true,
        productName: true,
        quantity: true,
        merchantLineTotal: true,
        order: {
          select: {
            id: true,
            customerId: true,
            customer: { select: { name: true } },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: { ownerId: actor.id },
      select: {
        id: true,
        name: true,
        rating: true,
        reviewCount: true,
        stockQuantity: true,
        isPublished: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.order.count({
      where: {
        createdAt: { gte: from, lt: until },
        items: { some: { sellerId: actor.id } },
        status: OrderStatus.cancelled,
      },
    }),
    prisma.productView.count({
      where: { product: { ownerId: actor.id }, viewedAt: { gte: from, lt: until } },
    }),
    prisma.productReview.count({
      where: { product: { ownerId: actor.id }, createdAt: { gte: from, lt: until } },
    }),
    prisma.productFavorite.count({
      where: {
        product: { ownerId: actor.id },
        user: { is: { role: UserRole.customer } },
      },
    }),
    prisma.productEngagementEvent.groupBy({
      by: ["eventType"],
      where: {
        product: { ownerId: actor.id },
        eventType: { in: ["wishlist_add", "wishlist_remove"] },
        createdAt: { gte: from, lt: until },
      },
      _count: { _all: true },
    }),
    prisma.$queryRaw<{
      additions: number;
      unitsAdded: number;
      cartSessions: number;
      cartProductPairs: number;
      convertedCartProducts: number;
      abandonedCartProducts: number;
      removals: number;
    }[]>(Prisma.sql`
      WITH cart_products AS (
        SELECT
          e."productId",
          e."cartSessionId",
          COUNT(*)::int AS additions,
          SUM(e."quantity")::int AS units,
          BOOL_OR(o."id" IS NOT NULL) AS "checkoutStarted",
          BOOL_OR(o."id" IS NOT NULL AND ${verifiedCompletedOrderSql}) AS converted
        FROM "ProductEngagementEvent" e
        LEFT JOIN "Order" o ON o."id" = e."orderId"
        WHERE e."eventType" = 'cart_add'
          AND e."createdAt" >= ${from}
          AND e."createdAt" < ${until}
          AND e."cartSessionId" IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM "Product" p
            WHERE p."id" = e."productId" AND p."ownerId" = ${actor.id}
          )
        GROUP BY e."productId", e."cartSessionId"
      ),
      cart_activity AS (
        SELECT DISTINCT ON (e."productId", e."cartSessionId")
          e."productId",
          e."cartSessionId",
          e."eventType",
          e."createdAt"
        FROM "ProductEngagementEvent" e
        WHERE e."eventType" IN ('cart_add', 'cart_remove')
          AND e."createdAt" >= ${from}
          AND e."createdAt" < ${until}
          AND e."cartSessionId" IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM "Product" p
            WHERE p."id" = e."productId" AND p."ownerId" = ${actor.id}
          )
        ORDER BY e."productId", e."cartSessionId", e."createdAt" DESC, e."id" DESC
      )
      SELECT
        COALESCE(SUM(cp.additions), 0)::int AS additions,
        COALESCE(SUM(cp.units), 0)::int AS "unitsAdded",
        COUNT(DISTINCT cp."cartSessionId")::int AS "cartSessions",
        COUNT(*)::int AS "cartProductPairs",
        COUNT(*) FILTER (WHERE cp.converted)::int AS "convertedCartProducts",
        COUNT(*) FILTER (
          WHERE NOT cp."checkoutStarted"
            AND activity."eventType" = 'cart_add'
            AND activity."createdAt" < ${abandonCutoff}
        )::int AS "abandonedCartProducts",
        (
          SELECT COUNT(*)::int
          FROM "ProductEngagementEvent" e
          WHERE e."eventType" = 'cart_remove'
            AND e."createdAt" >= ${from}
            AND e."createdAt" < ${until}
            AND EXISTS (
              SELECT 1 FROM "Product" p
              WHERE p."id" = e."productId" AND p."ownerId" = ${actor.id}
            )
        ) AS removals
      FROM cart_products cp
      LEFT JOIN cart_activity activity
        ON activity."productId" = cp."productId"
        AND activity."cartSessionId" = cp."cartSessionId"
    `),
    prisma.$queryRaw<{
      id: string;
      name: string;
      additions: number;
      units: number;
      carts: number;
      convertedCarts: number;
    }[]>(Prisma.sql`
      WITH cart_products AS (
        SELECT
          e."productId",
          e."cartSessionId",
          COUNT(*)::int AS additions,
          SUM(e."quantity")::int AS units,
          BOOL_OR(o."id" IS NOT NULL AND ${verifiedCompletedOrderSql}) AS converted
        FROM "ProductEngagementEvent" e
        LEFT JOIN "Order" o ON o."id" = e."orderId"
        WHERE e."eventType" = 'cart_add'
          AND e."createdAt" >= ${from}
          AND e."createdAt" < ${until}
          AND e."cartSessionId" IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM "Product" p
            WHERE p."id" = e."productId" AND p."ownerId" = ${actor.id}
          )
        GROUP BY e."productId", e."cartSessionId"
      )
      SELECT
        p."id",
        p."name",
        SUM(cp.additions)::int AS additions,
        SUM(cp.units)::int AS units,
        COUNT(*)::int AS carts,
        COUNT(*) FILTER (WHERE cp.converted)::int AS "convertedCarts"
      FROM cart_products cp
      JOIN "Product" p ON p."id" = cp."productId"
      GROUP BY p."id", p."name"
      ORDER BY SUM(cp.units) DESC, SUM(cp.additions) DESC
      LIMIT 10
    `),
    prisma.$queryRaw<{
      id: string;
      name: string;
      saves: number;
    }[]>(Prisma.sql`
      SELECT p."id", p."name", COUNT(f."id")::int AS saves
      FROM "Product" p
      JOIN "ProductFavorite" f ON f."productId" = p."id"
      JOIN "User" u ON u."id" = f."userId" AND u."role" = 'customer'
      WHERE p."ownerId" = ${actor.id}
      GROUP BY p."id", p."name"
      ORDER BY COUNT(f."id") DESC, p."name" ASC
      LIMIT 10
    `),
    prisma.$queryRaw<{
      date: Date;
      views: number;
      additions: number;
      removals: number;
      wishlistAdds: number;
      wishlistRemovals: number;
      completedOrders: number;
    }[]>(Prisma.sql`
      WITH days AS (
        SELECT generate_series(${from}::date, ${until}::date - 1, interval '1 day')::date AS day
      ),
      views AS (
        SELECT (v."viewedAt" AT TIME ZONE 'UTC')::date AS day, COUNT(*)::int AS count
        FROM "ProductView" v
        JOIN "Product" p ON p."id" = v."productId"
        WHERE p."ownerId" = ${actor.id}
          AND v."viewedAt" >= ${from} AND v."viewedAt" < ${until}
        GROUP BY day
      ),
      cart_adds AS (
        SELECT
          (e."createdAt" AT TIME ZONE 'UTC')::date AS day,
          COUNT(*) FILTER (WHERE e."eventType" = 'cart_add')::int AS additions,
          COUNT(*) FILTER (WHERE e."eventType" = 'cart_remove')::int AS removals
        FROM "ProductEngagementEvent" e
        JOIN "Product" p ON p."id" = e."productId"
        WHERE p."ownerId" = ${actor.id}
          AND e."eventType" IN ('cart_add', 'cart_remove')
          AND e."createdAt" >= ${from} AND e."createdAt" < ${until}
        GROUP BY day
      ),
      wishlist AS (
        SELECT
          (e."createdAt" AT TIME ZONE 'UTC')::date AS day,
          COUNT(*) FILTER (WHERE e."eventType" = 'wishlist_add')::int AS additions,
          COUNT(*) FILTER (WHERE e."eventType" = 'wishlist_remove')::int AS removals
        FROM "ProductEngagementEvent" e
        JOIN "Product" p ON p."id" = e."productId"
        WHERE p."ownerId" = ${actor.id}
          AND e."eventType" IN ('wishlist_add', 'wishlist_remove')
          AND e."createdAt" >= ${from} AND e."createdAt" < ${until}
        GROUP BY day
      ),
      sales AS (
        SELECT (o."createdAt" AT TIME ZONE 'UTC')::date AS day, COUNT(DISTINCT o."id")::int AS count
        FROM "Order" o
        WHERE o."createdAt" >= ${from} AND o."createdAt" < ${until}
          AND ${verifiedCompletedOrderSql}
          AND EXISTS (
            SELECT 1 FROM "OrderItem" oi
            WHERE oi."orderId" = o."id" AND oi."sellerId" = ${actor.id}
          )
        GROUP BY day
      )
      SELECT
        days.day AS date,
        COALESCE(views.count, 0)::int AS views,
        COALESCE(cart_adds.additions, 0)::int AS additions,
        COALESCE(cart_adds.removals, 0)::int AS removals,
        COALESCE(wishlist.additions, 0)::int AS "wishlistAdds",
        COALESCE(wishlist.removals, 0)::int AS "wishlistRemovals",
        COALESCE(sales.count, 0)::int AS "completedOrders"
      FROM days
      LEFT JOIN views ON views.day = days.day
      LEFT JOIN cart_adds ON cart_adds.day = days.day
      LEFT JOIN wishlist ON wishlist.day = days.day
      LEFT JOIN sales ON sales.day = days.day
      ORDER BY days.day DESC
    `),
    prisma.$queryRaw<{
      id: string;
      name: string;
      views: number;
      previousViews: number;
      cartAdds: number;
      currentSaves: number;
    }[]>(Prisma.sql`
      WITH recent_views AS (
        SELECT v."productId", COUNT(*)::int AS views
        FROM "ProductView" v
        WHERE v."viewedAt" >= ${from} AND v."viewedAt" < ${until}
          AND EXISTS (
            SELECT 1 FROM "Product" p
            WHERE p."id" = v."productId" AND p."ownerId" = ${actor.id}
          )
        GROUP BY v."productId"
      ),
      previous_views AS (
        SELECT v."productId", COUNT(*)::int AS views
        FROM "ProductView" v
        WHERE v."viewedAt" >= ${previousFrom} AND v."viewedAt" < ${from}
          AND EXISTS (
            SELECT 1 FROM "Product" p
            WHERE p."id" = v."productId" AND p."ownerId" = ${actor.id}
          )
        GROUP BY v."productId"
      ),
      cart_adds AS (
        SELECT e."productId", COUNT(*)::int AS additions
        FROM "ProductEngagementEvent" e
        WHERE e."eventType" = 'cart_add'
          AND e."createdAt" >= ${from} AND e."createdAt" < ${until}
          AND EXISTS (
            SELECT 1 FROM "Product" p
            WHERE p."id" = e."productId" AND p."ownerId" = ${actor.id}
          )
        GROUP BY e."productId"
      ),
      saves AS (
        SELECT f."productId", COUNT(*)::int AS saves
        FROM "ProductFavorite" f
        JOIN "User" u ON u."id" = f."userId" AND u."role" = 'customer'
        WHERE EXISTS (
          SELECT 1 FROM "Product" p
          WHERE p."id" = f."productId" AND p."ownerId" = ${actor.id}
        )
        GROUP BY f."productId"
      )
      SELECT
        p."id",
        p."name",
        COALESCE(rv.views, 0)::int AS views,
        COALESCE(pv.views, 0)::int AS "previousViews",
        COALESCE(ca.additions, 0)::int AS "cartAdds",
        COALESCE(s.saves, 0)::int AS "currentSaves"
      FROM "Product" p
      LEFT JOIN recent_views rv ON rv."productId" = p."id"
      LEFT JOIN previous_views pv ON pv."productId" = p."id"
      LEFT JOIN cart_adds ca ON ca."productId" = p."id"
      LEFT JOIN saves s ON s."productId" = p."id"
      WHERE p."ownerId" = ${actor.id}
        AND (COALESCE(rv.views, 0) > 0 OR COALESCE(ca.additions, 0) > 0 OR COALESCE(s.saves, 0) > 0)
      ORDER BY COALESCE(rv.views, 0) DESC, COALESCE(ca.additions, 0) DESC
      LIMIT 10
    `),
  ]);

  const byProduct = new Map<
    string,
    { name: string; quantity: number; revenue: number; orders: number }
  >();
  const salesByOrder = new Map<
    string,
    { customerId: string; customerName: string; revenue: number; units: number }
  >();
  for (const item of orderItems) {
    const key = item.productId ?? item.productName;
    const current = byProduct.get(key) ?? {
      name: item.productName,
      quantity: 0,
      revenue: 0,
      orders: 0,
    };
    current.quantity += item.quantity;
    current.revenue += item.merchantLineTotal;
    current.orders += 1;
    byProduct.set(key, current);
    const order = salesByOrder.get(item.order.id) ?? {
      customerId: item.order.customerId,
      customerName: item.order.customer.name,
      revenue: 0,
      units: 0,
    };
    order.revenue += item.merchantLineTotal;
    order.units += item.quantity;
    salesByOrder.set(item.order.id, order);
  }

  const customers = new Map<
    string,
    { name: string; orders: number; purchases: number; units: number }
  >();
  for (const order of salesByOrder.values()) {
    const current = customers.get(order.customerId) ?? {
      name: order.customerName,
      orders: 0,
      purchases: 0,
      units: 0,
    };
    current.orders += 1;
    current.purchases += order.revenue;
    current.units += order.units;
    customers.set(order.customerId, current);
  }
  const customerRows = [...customers.values()].sort(
    (left, right) => right.purchases - left.purchases,
  );
  const productRows = [...byProduct.entries()]
    .map(([id, row]) => ({ id, ...row }))
    .sort((a, b) => b.revenue - a.revenue);
  const totalRevenue = orderItems.reduce((sum, item) => sum + item.merchantLineTotal, 0);
  const totalUnits = orderItems.reduce((sum, item) => sum + item.quantity, 0);
  const ratedProducts = products.filter((product) => product.reviewCount > 0);
  const averageRating = ratedProducts.length
    ? ratedProducts.reduce((sum, product) => sum + product.rating, 0) /
      ratedProducts.length
    : 0;
  const salesOrders = salesByOrder.size;
  const repeatCustomers = customerRows.filter((customer) => customer.orders > 1).length;
  const cartConversionRate = cartMetrics[0]?.cartProductPairs
    ? (cartMetrics[0].convertedCartProducts / cartMetrics[0].cartProductPairs) * 100
    : 0;
  const eventCount = (eventType: "wishlist_add" | "wishlist_remove") =>
    wishlistEvents.find((event) => event.eventType === eventType)?._count._all ?? 0;

  return {
    period: "Last 30 days",
    totalRevenue,
    totalUnits,
    salesOrders,
    cancelledOrders,
    averageRating,
    productViews,
    productReviews,
    favorites,
    wishlistAdds: eventCount("wishlist_add"),
    wishlistRemovals: eventCount("wishlist_remove"),
    cart: {
      additions: cartMetrics[0]?.additions ?? 0,
      unitsAdded: cartMetrics[0]?.unitsAdded ?? 0,
      sessions: cartMetrics[0]?.cartSessions ?? 0,
      productPairs: cartMetrics[0]?.cartProductPairs ?? 0,
      convertedProductPairs: cartMetrics[0]?.convertedCartProducts ?? 0,
      abandonedProductPairs: cartMetrics[0]?.abandonedCartProducts ?? 0,
      removals: cartMetrics[0]?.removals ?? 0,
      conversionRate: cartConversionRate,
    },
    customers: {
      unique: customerRows.length,
      returning: repeatCustomers,
      repeatRate: customerRows.length
        ? (repeatCustomers / customerRows.length) * 100
        : 0,
      averageOrderValue: salesOrders ? totalRevenue / salesOrders : 0,
      top: customerRows.slice(0, 10),
    },
    dailyTrends,
    cartProducts,
    wishlistProducts,
    trendingProducts: trendingProducts.map((product) => ({
      ...product,
      viewChange: product.previousViews
        ? ((product.views - product.previousViews) / product.previousViews) * 100
        : null,
    })),
    products,
    bestSellers: productRows.slice(0, 10),
  };
}

export async function getMerchantDashboardData(actor: MerchantActor) {
  assertMerchant(actor);
  return getCachedMerchantDashboardData(actor.id);
}

async function getCachedMerchantDashboardData(merchantId: string) {
  "use cache";
  cacheLife({ stale: 5, revalidate: 15, expire: 60 });

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const firstDay = new Date(today);
  firstDay.setUTCDate(firstDay.getUTCDate() - 6);
  const viewsFrom = new Date(today);
  viewsFrom.setUTCDate(viewsFrom.getUTCDate() - 29);

  const productWhere = { ownerId: merchantId };
  const orderWhere = { items: { some: { sellerId: merchantId } } };
  const [
    summaryRows,
    recentProducts,
    recentOrders,
    bestSellers,
    shopProfile,
    merchantKyc,
  ] = await Promise.all([
    prisma.$queryRaw<{
      totalProducts: number;
      publishedProducts: number;
      unpublishedProducts: number;
      outOfStockProducts: number;
      lowStockProducts: number;
      productViews: number;
      totalOrders: number;
      pendingOrders: number;
      confirmedOrders: number;
      fulfilledOrders: number;
      earned: number;
      paid: number;
      reserved: number;
      dailyOrders: { day: string; count: number }[];
    }[]>(Prisma.sql`
      WITH product_stats AS (
        SELECT COUNT(*)::int AS "totalProducts",
          COUNT(*) FILTER (WHERE p."isPublished")::int AS "publishedProducts",
          COUNT(*) FILTER (WHERE NOT p."isPublished")::int AS "unpublishedProducts",
          COUNT(*) FILTER (WHERE p."stockQuantity" = 0)::int AS "outOfStockProducts",
          COUNT(*) FILTER (
            WHERE p."stockQuantity" <= COALESCE(p."lowStockThreshold", c."lowStockThreshold", 3)
          )::int AS "lowStockProducts",
          (
            SELECT COUNT(*)::int
            FROM "ProductView" pv
            INNER JOIN "Product" viewed_product ON viewed_product."id" = pv."productId"
            WHERE viewed_product."ownerId" = ${merchantId}
              AND pv."viewedAt" >= ${viewsFrom}
          ) AS "productViews"
        FROM "Product" p
        LEFT JOIN "ProductCategoryCatalog" c ON c."slug" = p."category"
        WHERE p."ownerId" = ${merchantId}
      ),
      order_stats AS (
        SELECT COUNT(*)::int AS "totalOrders",
          COUNT(*) FILTER (WHERE o."status" = ${OrderStatus.pending}::"OrderStatus")::int AS "pendingOrders",
          COUNT(*) FILTER (WHERE o."status" = ${OrderStatus.confirmed}::"OrderStatus")::int AS "confirmedOrders",
          COUNT(*) FILTER (WHERE o."status" = ${OrderStatus.fulfilled}::"OrderStatus")::int AS "fulfilledOrders"
        FROM "Order" o
        WHERE EXISTS (
          SELECT 1 FROM "OrderItem" oi
          WHERE oi."orderId" = o."id" AND oi."sellerId" = ${merchantId}
        )
      ),
      eligible_earnings AS (
        SELECT COALESCE(SUM(oi."merchantLineTotal"), 0)::double precision AS earned
        FROM "OrderItem" oi
        INNER JOIN "Order" o ON o."id" = oi."orderId"
        WHERE oi."sellerId" = ${merchantId}
          AND o."status" = ${OrderStatus.fulfilled}::"OrderStatus"
          AND NOT EXISTS (
            SELECT 1 FROM "OrderRefund" r
            WHERE r."orderId" = o."id"
              AND r."status" IN (
                ${RefundStatus.requested}::"RefundStatus",
                ${RefundStatus.approved}::"RefundStatus",
                ${RefundStatus.refunded}::"RefundStatus"
              )
          )
          AND (
            EXISTS (
              SELECT 1 FROM "OrderPaymentProof" pp
              WHERE pp."orderId" = o."id"
                AND pp."status" = ${OrderPaymentProofStatus.approved}::"OrderPaymentProofStatus"
            )
            OR (
              o."paymentMode" = ${OrderPaymentMode.cash_on_delivery}::"OrderPaymentMode"
              AND o."cashCollectedAt" IS NOT NULL
            )
          )
      ),
      payout_totals AS (
        SELECT
          COALESCE(SUM("amount") FILTER (
            WHERE "status" = ${MerchantPayoutStatus.paid}::"MerchantPayoutStatus"
          ), 0)::double precision AS paid,
          COALESCE(SUM("amount") FILTER (
            WHERE "status" = ${MerchantPayoutStatus.requested}::"MerchantPayoutStatus"
          ), 0)::double precision AS reserved
        FROM "MerchantPayout"
        WHERE "merchantId" = ${merchantId}
          AND "status" IN (
            ${MerchantPayoutStatus.requested}::"MerchantPayoutStatus",
            ${MerchantPayoutStatus.paid}::"MerchantPayoutStatus"
          )
      ),
      daily_orders AS (
        SELECT TO_CHAR(o."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
          COUNT(DISTINCT o."id")::int AS count
        FROM "Order" o
        WHERE o."createdAt" >= ${firstDay}
          AND EXISTS (
            SELECT 1 FROM "OrderItem" oi
            WHERE oi."orderId" = o."id" AND oi."sellerId" = ${merchantId}
          )
        GROUP BY 1
      )
      SELECT product_stats.*, order_stats.*, eligible_earnings.earned,
        payout_totals.paid, payout_totals.reserved,
        COALESCE(
          (SELECT jsonb_agg(jsonb_build_object('day', day, 'count', count) ORDER BY day)
            FROM daily_orders),
          '[]'::jsonb
        ) AS "dailyOrders"
      FROM product_stats
      CROSS JOIN order_stats
      CROSS JOIN eligible_earnings
      CROSS JOIN payout_totals
    `),
    prisma.product.findMany({
      where: productWhere,
      select: {
        id: true,
        name: true,
        category: true,
        categoryInfo: { select: { name: true } },
        image: true,
        price: true,
        minimumPrice: true,
        maximumPrice: true,
        stockQuantity: true,
        rating: true,
        reviewCount: true,
        isPublished: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.order.findMany({
      where: orderWhere,
      select: {
        id: true,
        status: true,
        createdAt: true,
        items: {
          where: { sellerId: merchantId },
          select: {
            id: true,
            productName: true,
            quantity: true,
            merchantUnitPrice: true,
            merchantLineTotal: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.orderItem.groupBy({
      by: ["productId", "productName"],
      where: {
        sellerId: merchantId,
        productId: { not: null },
        order: { status: { not: OrderStatus.cancelled } },
      },
      _sum: { quantity: true, merchantLineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.merchantShop.findUnique({
      where: { merchantId },
      select: { name: true, slug: true },
    }),
    prisma.merchantKyc.findUnique({
      where: { userId: merchantId },
      select: { status: true },
    }),
  ]);

  const summary = summaryRows[0];
  if (!summary) {
    throw new Error("Merchant dashboard summary query returned no rows");
  }

  const orderCounts = new Map(summary.dailyOrders.map(({ day, count }) => [day, count]));
  const orderActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(firstDay);
    date.setUTCDate(firstDay.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      day: new Intl.DateTimeFormat("en", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
      count: orderCounts.get(key) ?? 0,
    };
  });

  return {
    stats: {
      totalProducts: summary.totalProducts,
      publishedProducts: summary.publishedProducts,
      unpublishedProducts: summary.unpublishedProducts,
      outOfStockProducts: summary.outOfStockProducts,
      lowStockProducts: summary.lowStockProducts,
      totalOrders: summary.totalOrders,
      pendingOrders: summary.pendingOrders,
      confirmedOrders: summary.confirmedOrders,
      fulfilledOrders: summary.fulfilledOrders,
    },
    shop: {
      name: shopProfile?.name ?? null,
      slug: shopProfile?.slug ?? null,
      verificationStatus:
        merchantKyc?.status === MerchantKycStatus.approved
          ? "approved"
          : merchantKyc?.status === MerchantKycStatus.pending
            ? "pending"
            : "not_submitted",
    },
    productViews: summary.productViews,
    availableBalance: Math.max(0, summary.earned - summary.paid - summary.reserved),
    orderActivity,
    recentProducts: recentProducts.map(({ categoryInfo, ...product }) => ({
      ...product,
      category: categoryInfo.name,
    })),
    recentOrders,
    bestSellers: bestSellers.map((item) => ({
      name: item.productName,
      quantity: item._sum?.quantity ?? 0,
      value: item._sum?.merchantLineTotal ?? 0,
    })),
  };
}

export async function getMerchantProducts(
  actor: MerchantActor,
  query: ListProductsQuery,
  filter: MerchantProductFilter = "all",
) {
  assertMerchant(actor);
  const where: Prisma.ProductWhereInput = {
    ...getMerchantProductFilterWhere(actor.id, filter),
    ...(query.category ? { category: query.category } : {}),
    ...(query.q
      ? {
          OR: [
            {
              name: {
                contains: query.q,
                mode: Prisma.QueryMode.insensitive,
              },
            },
            {
              nameRw: {
                contains: query.q,
                mode: Prisma.QueryMode.insensitive,
              },
            },
            {
              nameFr: {
                contains: query.q,
                mode: Prisma.QueryMode.insensitive,
              },
            },
            {
              sku: {
                contains: query.q,
                mode: Prisma.QueryMode.insensitive,
              },
            },
            {
              brand: {
                contains: query.q,
                mode: Prisma.QueryMode.insensitive,
              },
            },
          ],
        }
      : {}),
  };

  const [
    products,
    total,
    totalProducts,
    publishedProducts,
    unpublishedProducts,
    outOfStockProducts,
    draftProducts,
    pendingProducts,
    scheduledProducts,
    rejectedProducts,
    hiddenProducts,
    featuredProducts,
    archivedProducts,
  ] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        sku: true,
        name: true,
        category: true,
        categoryInfo: { select: { name: true } },
        image: true,
        price: true,
        minimumPrice: true,
        maximumPrice: true,
        stockQuantity: true,
        rating: true,
        reviewCount: true,
        isPublished: true,
        archivedAt: true,
        moderationStatus: true,
        scheduledAt: true,
        scheduledTimezone: true,
        moderationReason: true,
        createdAt: true,
      },
      orderBy:
        query.sort === "price-low"
          ? { price: "asc" }
          : query.sort === "price-high"
            ? { price: "desc" }
            : query.sort === "rating"
              ? { rating: "desc" }
              : { createdAt: "desc" },
      take: query.limit,
      skip: query.offset,
    }),
    prisma.product.count({ where }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null } }),
    prisma.product.count({
      where: { ownerId: actor.id, archivedAt: null, isPublished: true },
    }),
    prisma.product.count({
      where: { ownerId: actor.id, archivedAt: null, isPublished: false },
    }),
    prisma.product.count({
      where: { ownerId: actor.id, archivedAt: null, stockQuantity: 0 },
    }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null, moderationStatus: "draft" } }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null, moderationStatus: "pending" } }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null, moderationStatus: "scheduled" } }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null, moderationStatus: "rejected" } }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null, moderationStatus: "hidden" } }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: null, isFeatured: true, isPublished: true } }),
    prisma.product.count({ where: { ownerId: actor.id, archivedAt: { not: null } } }),
  ]);

  return {
    products: products.map(({ categoryInfo, ...product }) => ({
      ...product,
      category: categoryInfo.name,
    })),
    total,
    summary: {
      totalProducts,
      publishedProducts,
      unpublishedProducts,
      outOfStockProducts,
      draftProducts,
      pendingProducts,
      scheduledProducts,
      rejectedProducts,
      hiddenProducts,
      featuredProducts,
      archivedProducts,
    },
  };
}

export async function getMerchantProduct(actor: MerchantActor, id: string) {
  assertMerchant(actor);
  const product = await prisma.product.findFirst({
    where: { id, ownerId: actor.id },
    select: {
      id: true,
      sku: true,
      brand: true,
      subcategoryId: true,
      subcategory: {
        select: { id: true, name: true, category: true, isActive: true },
      },
      name: true,
      nameRw: true,
      nameFr: true,
      description: true,
      condition: true,
      warranty: true,
      specifications: true,
      returnPolicy: true,
      deliveryInformation: true,
      category: true,
      categoryInfo: { select: { name: true } },
      price: true,
      previousPrice: true,
      minimumPrice: true,
      maximumPrice: true,
      image: true,
      location: true,
      stockQuantity: true,
      lowStockThreshold: true,
      isPublished: true,
      moderationStatus: true,
      scheduledAt: true,
      scheduledTimezone: true,
      moderationReason: true,
      archivedAt: true,
      uploadedImages: {
        select: { id: true, sortOrder: true },
        orderBy: { sortOrder: "asc" },
      },
      createdAt: true,
    },
  });
  if (!product) return null;
  return {
    ...product,
    specifications:
      product.specifications === null
        ? null
        : productSpecificationSchema.parse(product.specifications),
  };
}

export async function getMerchantOrders(
  actor: MerchantActor,
  filter?: MerchantOrderFilter,
) {
  assertMerchant(actor);
  const sellerItems = { items: { some: { sellerId: actor.id } } };
  const fulfillmentStatus = Object.values(MerchantFulfillmentStatus).includes(
    filter as MerchantFulfillmentStatus,
  )
    ? (filter as MerchantFulfillmentStatus)
    : filter === "new" || filter === "pending_confirmation"
      ? MerchantFulfillmentStatus.pending
      : undefined;
  const where: Prisma.OrderWhereInput = {
    ...sellerItems,
    merchantFulfillments: {
      some: {
        sellerId: actor.id,
        ...(fulfillmentStatus ? { status: fulfillmentStatus } : {}),
      },
    },
    ...(filter === "new" ? { status: OrderStatus.pending } : {}),
    ...(filter === "payment_verified"
      ? {
          OR: [
            { cashCollectedAt: { not: null } },
            {
              paymentProofs: {
                some: { status: OrderPaymentProofStatus.approved },
              },
            },
          ],
        }
      : {}),
    ...(filter === "completed" ? { status: OrderStatus.fulfilled } : {}),
  };
  const fulfillmentWhere = { sellerId: actor.id };
  const sellerOrders: Prisma.OrderWhereInput = {
    ...sellerItems,
    merchantFulfillments: { some: { sellerId: actor.id } },
  };
  const [orders, total, pending, confirmed, processing, readyForDelivery, shipped, delivered, cancelled, newOrders, paymentVerified, completed] =
    await prisma.$transaction([
      prisma.order.findMany({
        where,
        select: {
          id: true,
          status: true,
          createdAt: true,
          paymentMode: true,
          cashCollectedAt: true,
          paymentProofs: { select: { status: true } },
          merchantFulfillments: {
            where: { sellerId: actor.id },
            select: { status: true },
            take: 1,
          },
          items: {
            where: { sellerId: actor.id },
            select: {
              id: true,
              productName: true,
              productImage: true,
              merchantUnitPrice: true,
              quantity: true,
              merchantLineTotal: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.merchantOrderFulfillment.count({ where: fulfillmentWhere }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.pending },
      }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.confirmed },
      }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.processing },
      }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.ready_for_delivery },
      }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.shipped },
      }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.delivered },
      }),
      prisma.merchantOrderFulfillment.count({
        where: { ...fulfillmentWhere, status: MerchantFulfillmentStatus.cancelled },
      }),
      prisma.order.count({
        where: {
          ...sellerOrders,
          status: OrderStatus.pending,
          merchantFulfillments: {
            some: {
              sellerId: actor.id,
              status: MerchantFulfillmentStatus.pending,
            },
          },
        },
      }),
      prisma.order.count({
        where: {
          ...sellerOrders,
          OR: [
            { cashCollectedAt: { not: null } },
            {
              paymentProofs: {
                some: { status: OrderPaymentProofStatus.approved },
              },
            },
          ],
        },
      }),
      prisma.order.count({
        where: { ...sellerOrders, status: OrderStatus.fulfilled },
      }),
    ]);

  const merchantSubOrders = await getMerchantSubOrdersByOrderIds(
    orders.map((order) => order.id),
    actor.id,
  );
  return {
    orders: orders.map((order) => ({
      ...order,
      merchantSubOrders: merchantSubOrders.get(order.id) ?? [],
    })),
    total,
    pending,
    confirmed,
    processing,
    readyForDelivery,
    shipped,
    delivered,
    cancelled,
    newOrders,
    paymentVerified,
    completed,
  };
}

export async function getMerchantProfile(actor: MerchantActor) {
  assertMerchant(actor);
  return prisma.user.findUnique({
    where: { id: actor.id },
    select: { name: true, email: true, phone: true, createdAt: true },
  });
}

export async function updateMerchantProfile(
  actor: MerchantActor,
  input: { name: string; phone: string | null },
) {
  assertMerchant(actor);
  return prisma.$transaction(async (transaction) => {
    const previous = await transaction.user.findFirst({
      where: {
        id: actor.id,
        role: UserRole.seller,
        isSuspended: false,
        isAnonymized: false,
      },
      select: { name: true, phone: true },
    });
    if (!previous) return null;
    const updated = await transaction.$executeRaw(
      Prisma.sql`
        UPDATE "User"
        SET "name" = ${input.name},
            "phone" = ${input.phone},
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${actor.id}
          AND "role" = ${UserRole.seller}::"UserRole"
          AND "isSuspended" = false
          AND "isAnonymized" = false
      `,
    );
    if (updated !== 1) return null;
    const changedFields = [
      ...(previous.name !== input.name ? ["name"] : []),
      ...(previous.phone !== input.phone ? ["phone"] : []),
    ];
    if (changedFields.length) {
      await recordMerchantActivityAudit(transaction, {
        merchantId: actor.id,
        actorId: actor.id,
        entityType: "settings",
        entityId: actor.id,
        entityLabel: "Account profile",
        action: "profile_updated",
        details: {
          changedFields,
          changes: createAuditChanges(previous, input, changedFields),
        },
      });
    }
    return transaction.user.findUnique({
      where: { id: actor.id },
      select: { name: true, email: true, phone: true, createdAt: true },
    });
  });
}

export async function getMerchantOrder(
  actor: MerchantActor,
  id: string,
  canManage = false,
) {
  assertMerchant(actor);
  const order = await prisma.order.findFirst({
    where: {
      id,
      items: { some: { sellerId: actor.id } },
    },
    select: {
      id: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      fulfillmentMethod: true,
      paymentMode: true,
      cashCollectedAt: true,
      ...(canManage
        ? {
            deliveryName: true,
            deliveryPhone: true,
            deliveryAddress: true,
            pickupLocation: true,
          }
        : {}),
      paymentProofs: { select: { status: true } },
      merchantFulfillments: {
        where: { sellerId: actor.id },
        select: {
          status: true,
          carrier: true,
          trackingNumber: true,
          shippedAt: true,
          deliveredAt: true,
          notes: true,
          events: {
            select: {
              id: true,
              eventType: true,
              note: true,
              createdAt: true,
              actor: { select: { name: true } },
            },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          },
        },
        take: 1,
      },
      items: {
        where: { sellerId: actor.id },
        select: {
          id: true,
          productName: true,
          productImage: true,
          sellerName: true,
          merchantUnitPrice: true,
          quantity: true,
          merchantLineTotal: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!order) return null;

  const merchantSubOrders = (
    await getMerchantSubOrdersByOrderIds([order.id], actor.id)
  ).get(order.id) ?? [];
  return { ...order, merchantSubOrders };
}
