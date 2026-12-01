import "server-only";

import {
  MerchantKycStatus,
  OrderStatus,
  Prisma,
  RefundStatus,
  OrderPaymentProofStatus,
  UserRole,
} from "@prisma/client";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import {
  getDefaultAnalyticsDateRange,
  type AnalyticsDateRange,
} from "@/lib/validation/super-admin-analytics";
import type { GeocodedMapPoint } from "@/lib/geocoding/types";

export type AnalyticsMetric = {
  label: string;
  value: number;
  displayValue?: string;
  detail: string;
  tone: "blue" | "green" | "yellow" | "red";
  href: string;
};

export type AnalyticsRow = {
  id: string;
  label: string;
  detail: string;
  indicator: string;
  metric: string;
  href: string;
};

export type SuperAdminAnalyticsReport = {
  title: string;
  description: string;
  notice: string;
  rangeLabel: string;
  dateRange: { from: string; to: string; max: string };
  metrics: AnalyticsMetric[];
  columns: [string, string, string, string];
  rows: AnalyticsRow[];
  activity?: { day: string; count: number }[];
  activityTitle?: string;
  activityDescription?: string;
  activityUnit?: string;
  categories?: { label: string; count: number }[];
  mapLocations?: GeocodedMapPoint[];
};

type DailyCount = { day: string; count: number };

const reportRowLimit = 20;

function formatRangeLabel(range: AnalyticsDateRange) {
  const dateFormat = new Intl.DateTimeFormat("en-RW", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return `${dateFormat.format(range.start)} – ${dateFormat.format(
    new Date(range.endExclusive.getTime() - 1),
  )}`;
}

function getDailySeries(rows: DailyCount[], range: AnalyticsDateRange) {
  const counts = new Map(rows.map((row) => [row.day, row.count]));
  return Array.from({ length: range.days }, (_, index) => {
    const date = new Date(range.start);
    date.setUTCDate(range.start.getUTCDate() + index);
    return {
      day: date.toISOString().slice(5, 10),
      count: counts.get(date.toISOString().slice(0, 10)) ?? 0,
    };
  });
}

async function getOrdersReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);
  const [
    totalOrders,
    pendingOrders,
    confirmedOrders,
    fulfilledOrders,
    cancelledOrders,
    dailyOrders,
    orders,
  ] = await prisma.$transaction([
    prisma.order.count({
      where: { createdAt: { gte: range.start, lt: range.endExclusive } },
    }),
    prisma.order.count({
      where: {
        status: OrderStatus.pending,
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
    }),
    prisma.order.count({
      where: {
        status: OrderStatus.confirmed,
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
    }),
    prisma.order.count({
      where: {
        status: OrderStatus.fulfilled,
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
    }),
    prisma.order.count({
      where: {
        status: OrderStatus.cancelled,
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
    }),
    prisma.$queryRaw<DailyCount[]>(
      Prisma.sql`
        SELECT
          TO_CHAR("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS count
        FROM "Order"
        WHERE "createdAt" >= ${range.start}
          AND "createdAt" < ${range.endExclusive}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ),
    prisma.order.findMany({
      where: {
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
      select: {
        id: true,
        status: true,
        subtotal: true,
        currency: true,
        createdAt: true,
        customer: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: reportRowLimit,
    }),
    prisma.productCategoryCatalog.findMany({
      select: { slug: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    title,
    description: `Marketplace order activity · ${formatRangeLabel(range)}`,
    notice:
      "Order subtotals are shown as order records only. Payments are not integrated, so they are not verified revenue or payouts.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "Orders in period",
        value: totalOrders,
        detail: formatRangeLabel(range),
        tone: "blue",
        href: "/super-admin/orders",
      },
      {
        label: "Pending",
        value: pendingOrders,
        detail: "Awaiting an administrator decision",
        tone: "yellow",
        href: "/super-admin/orders/new-orders",
      },
      {
        label: "Confirmed",
        value: confirmedOrders,
        detail: "Current marketplace status",
        tone: "green",
        href: "/super-admin/orders/confirmed-orders",
      },
      {
        label: "Fulfilled",
        value: fulfilledOrders,
        detail: "Current marketplace status",
        tone: "green",
        href: "/super-admin/orders/completed-orders",
      },
      {
        label: "Cancelled",
        value: cancelledOrders,
        detail: `${totalOrders.toLocaleString("en-RW")} orders in this period`,
        tone: "red",
        href: "/super-admin/orders/cancelled-orders",
      },
    ],
    columns: ["Order", "Customer", "Status", "Order subtotal"],
    activityTitle: "Daily orders",
    activityDescription: "Number of orders created each day",
    activityUnit: "orders",
    activity: getDailySeries(dailyOrders, range),
    rows: orders.map((order) => ({
      id: order.id,
      label: `#${order.id.slice(-8).toUpperCase()}`,
      detail: `${order.customer.name} · ${order.customer.email} · ${new Intl.DateTimeFormat("en-RW", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(order.createdAt)}`,
      indicator: order.status,
      metric: `${order.subtotal.toLocaleString("en-RW")} ${order.currency}`,
      href: `/super-admin/records/orders/${encodeURIComponent(order.id)}`,
    })),
  };
}

async function getProductReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);
  const [
    totalProducts,
    publishedProducts,
    unpublishedProducts,
    outOfStockProducts,
    categoryGroups,
    bestSellers,
    supportedProductCategories,
  ] = await prisma.$transaction([
    prisma.product.count(),
    prisma.product.count({ where: { isPublished: true } }),
    prisma.product.count({ where: { isPublished: false } }),
    prisma.product.count({ where: { stockQuantity: 0 } }),
    prisma.product.groupBy({
      by: ["category"],
      _count: { category: true },
      orderBy: { category: "asc" },
    }),
    prisma.orderItem.groupBy({
      by: ["productId", "productName"],
      where: {
        productId: { not: null },
        order: {
          status: { not: OrderStatus.cancelled },
          createdAt: { gte: range.start, lt: range.endExclusive },
        },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: reportRowLimit,
    }),
    prisma.productCategoryCatalog.findMany({
      select: { slug: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const productIds = bestSellers
    .map((item) => item.productId)
    .filter((id): id is string => id !== null);
  const products = productIds.length
    ? await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: {
          id: true,
          category: true,
          categoryInfo: { select: { name: true } },
          stockQuantity: true,
          isPublished: true,
        },
      })
    : [];
  const productById = new Map(products.map((product) => [product.id, product]));
  const isCategoryReport = title === "Category Performance";
  const categoryCounts = new Map(
    categoryGroups.map((group) => [
      group.category,
      typeof group._count === "object" && group._count !== null
        ? group._count.category ?? 0
        : 0,
    ]),
  );
  const categoryRows = supportedProductCategories.map((category) => {
    const count = categoryCounts.get(category.slug) ?? 0;
    return {
      id: category.slug,
      label: category.name,
      detail: "Catalog category",
      indicator: `${count.toLocaleString("en-RW")} products`,
      metric: totalProducts
        ? `${Math.round((count / totalProducts) * 100)}%`
        : "0%",
      href: `/super-admin/products?category=${encodeURIComponent(category.slug)}`,
    };
  });

  return {
    title,
    description: `Current catalog and product demand · ${formatRangeLabel(range)}`,
    notice:
      "Best-selling quantities in the selected period exclude cancelled orders. Catalog counts are current; product views and paid-sales data are not collected.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "All products",
        value: totalProducts,
        detail: "Marketplace catalog",
        tone: "blue",
        href: "/super-admin/products",
      },
      {
        label: "Published",
        value: publishedProducts,
        detail: "Visible in the storefront",
        tone: "green",
        href: "/super-admin/products/published-products",
      },
      {
        label: "Unpublished",
        value: unpublishedProducts,
        detail: "Hidden from the storefront",
        tone: "yellow",
        href: "/super-admin/products/draft-products",
      },
      {
        label: "Out of stock",
        value: outOfStockProducts,
        detail: "Stock quantity is zero",
        tone: "red",
        href: "/super-admin/products/out-of-stock",
      },
    ],
    columns: isCategoryReport
      ? ["Category", "Catalog", "Products", "Catalog share"]
      : ["Product", "Publication", "Category · stock", "Units ordered"],
    categories: supportedProductCategories.map((category) => ({
      label: category.name,
      count: categoryCounts.get(category.slug) ?? 0,
    })),
    rows: isCategoryReport
      ? categoryRows
      : bestSellers.flatMap((item) => {
      if (!item.productId) return [];
      const product = productById.get(item.productId);
      if (!product) return [];
      return [
        {
          id: item.productId,
          label: item.productName,
          detail: product.isPublished ? "Published" : "Unpublished",
          indicator: `${product.categoryInfo.name} · ${product.stockQuantity} in stock`,
          metric: `${(item._sum?.quantity ?? 0).toLocaleString("en-RW")} units`,
          href: `/super-admin/records/products/${encodeURIComponent(item.productId)}`,
        },
      ];
    }),
  };
}

async function getMerchantReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);
  const [totalMerchants, newMerchants, sellers, soldUnits] =
    await prisma.$transaction([
      prisma.user.count({ where: { role: UserRole.seller } }),
      prisma.user.count({
        where: {
          role: UserRole.seller,
          createdAt: { gte: range.start, lt: range.endExclusive },
        },
      }),
      prisma.user.findMany({
        where: {
          role: UserRole.seller,
          createdAt: { gte: range.start, lt: range.endExclusive },
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          _count: { select: { products: true } },
        },
        orderBy: { createdAt: "desc" },
        take: reportRowLimit,
      }),
      prisma.orderItem.groupBy({
        by: ["sellerId"],
        where: {
          sellerId: { not: null },
          order: {
            status: { not: OrderStatus.cancelled },
            createdAt: { gte: range.start, lt: range.endExclusive },
          },
        },
        _sum: { quantity: true },
        orderBy: { sellerId: "asc" },
      }),
    ]);

  const unitsBySeller = new Map(
    soldUnits.map((group) => [group.sellerId, group._sum?.quantity ?? 0]),
  );
  const dateFormat = new Intl.DateTimeFormat("en-RW", {
    dateStyle: "medium",
    timeZone: "UTC",
  });

  return {
    title,
    description: `Merchant registrations and order-item activity · ${formatRangeLabel(range)}`,
    notice:
      "Merchant registrations and non-cancelled order units use the selected period. Catalog counts are current and do not represent merchant earnings or payouts.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "Merchants",
        value: totalMerchants,
        detail: "Seller accounts",
        tone: "blue",
        href: "/super-admin/merchants",
      },
      {
        label: "New merchants",
        value: newMerchants,
        detail: formatRangeLabel(range),
        tone: "green",
        href: "/super-admin/merchants",
      },
      {
        label: "Listed products",
        value: sellers.reduce((total, seller) => total + seller._count.products, 0),
        detail: "Across the displayed merchants",
        tone: "yellow",
        href: "/super-admin/products",
      },
      {
        label: "Units ordered",
        value: soldUnits.reduce(
          (total, seller) => total + (seller._sum?.quantity ?? 0),
          0,
        ),
        detail: "Non-cancelled orders",
        tone: "red",
        href: "/super-admin/orders",
      },
    ],
    columns: ["Merchant", "Account", "Catalog products", "Units ordered"],
    rows: sellers.map((seller) => ({
      id: seller.id,
      label: seller.name,
      detail: `${seller.email} · Joined ${dateFormat.format(seller.createdAt)}`,
      indicator: `${seller._count.products} products`,
      metric: `${(unitsBySeller.get(seller.id) ?? 0).toLocaleString("en-RW")} units`,
      href: `/super-admin/records/users/${encodeURIComponent(seller.id)}`,
    })),
  };
}

async function getCustomerReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);
  const [totalCustomers, newCustomers, customers, dailyCustomers] = await prisma.$transaction([
    prisma.user.count({ where: { role: UserRole.customer } }),
    prisma.user.count({
      where: {
        role: UserRole.customer,
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
    }),
    prisma.user.findMany({
      where: {
        role: UserRole.customer,
        createdAt: { gte: range.start, lt: range.endExclusive },
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
      take: reportRowLimit,
    }),
    prisma.$queryRaw<DailyCount[]>(
      Prisma.sql`
        SELECT
          TO_CHAR("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS count
        FROM "User"
        WHERE role = ${UserRole.customer}::"UserRole"
          AND "createdAt" >= ${range.start}
          AND "createdAt" < ${range.endExclusive}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ),
  ]);
  const dateFormat = new Intl.DateTimeFormat("en-RW", {
    dateStyle: "medium",
    timeZone: "UTC",
  });

  return {
    title,
    description: `Customer registrations and marketplace order counts · ${formatRangeLabel(range)}`,
    notice:
      "Customer registration counts use the selected period. Order counts reflect marketplace records, not payment or spending history.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    activity: getDailySeries(dailyCustomers, range),
    activityTitle: "Daily customer registrations",
    activityDescription: "Number of customer accounts registered each day",
    activityUnit: "customer registrations",
    metrics: [
      {
        label: "Customers",
        value: totalCustomers,
        detail: "Registered customer accounts",
        tone: "blue",
        href: "/super-admin/users/customers",
      },
      {
        label: "New customers",
        value: newCustomers,
        detail: formatRangeLabel(range),
        tone: "green",
        href: "/super-admin/users/customers",
      },
      {
        label: "Orders by recent customers",
        value: customers.reduce((total, customer) => total + customer._count.orders, 0),
        detail: `Across ${customers.length} displayed accounts`,
        tone: "yellow",
        href: "/super-admin/orders",
      },
      {
        label: "No orders yet",
        value: customers.filter((customer) => customer._count.orders === 0).length,
        detail: `Across ${customers.length} displayed accounts`,
        tone: "red",
        href: "/super-admin/users/customers",
      },
    ],
    columns: ["Customer", "Account", "Joined", "Orders"],
    rows: customers.map((customer) => ({
      id: customer.id,
      label: customer.name,
      detail: customer.email,
      indicator: dateFormat.format(customer.createdAt),
      metric: customer._count.orders.toLocaleString("en-RW"),
      href: `/super-admin/records/users/${encodeURIComponent(customer.id)}`,
    })),
  };
}

async function getRevenueReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);

  const [
    approvedProofs,
    cashCollections,
    approvedTotals,
    cashTotals,
    grossTotals,
    refundTotals,
    processedRefunds,
  ] = await prisma.$transaction([
      prisma.orderPaymentProof.findMany({
        where: {
          status: OrderPaymentProofStatus.approved,
          reviewedAt: { gte: range.start, lt: range.endExclusive },
        },
        select: {
          id: true,
          amount: true,
          currency: true,
          method: true,
          reviewedAt: true,
          orderId: true,
        },
        orderBy: { reviewedAt: "desc" },
        take: reportRowLimit,
      }),
      prisma.order.findMany({
        where: {
          cashCollectedAt: { gte: range.start, lt: range.endExclusive },
          status: { not: OrderStatus.cancelled },
        },
        select: {
          id: true,
          subtotal: true,
          currency: true,
          cashCollectedAt: true,
          cashCollectionReference: true,
          customer: { select: { name: true, email: true } },
        },
        orderBy: { cashCollectedAt: "desc" },
        take: reportRowLimit,
      }),
      prisma.orderPaymentProof.groupBy({
        by: ["currency"],
        orderBy: { currency: "asc" },
        where: {
          status: OrderPaymentProofStatus.approved,
          reviewedAt: { gte: range.start, lt: range.endExclusive },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.order.groupBy({
        by: ["currency"],
        orderBy: { currency: "asc" },
        where: {
          cashCollectedAt: { gte: range.start, lt: range.endExclusive },
          status: { not: OrderStatus.cancelled },
        },
        _sum: { subtotal: true },
        _count: { _all: true },
      }),
      prisma.order.groupBy({
        by: ["currency"],
        orderBy: { currency: "asc" },
        where: {
          createdAt: { gte: range.start, lt: range.endExclusive },
          status: { not: OrderStatus.cancelled },
        },
        _sum: { subtotal: true },
        _count: { _all: true },
      }),
      prisma.orderRefund.groupBy({
        by: ["currency"],
        orderBy: { currency: "asc" },
        where: {
          status: RefundStatus.refunded,
          refundedAt: { gte: range.start, lt: range.endExclusive },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.orderRefund.count({
        where: {
          status: RefundStatus.refunded,
          refundedAt: { gte: range.start, lt: range.endExclusive },
        },
      }),
    ]);

  const formatTotals = (totals: Record<string, number>) =>
    Object.entries(totals)
      .map(([currency, amount]) =>
        `${amount.toLocaleString("en-RW")} ${currency}`,
      )
      .join(" · ") || "0";

  const proofTotals = Object.fromEntries(
    approvedTotals.map((row) => [row.currency, row._sum?.amount ?? 0]),
  );
  const collectedCashTotals = Object.fromEntries(
    cashTotals.map((row) => [row.currency, row._sum?.subtotal ?? 0]),
  );
  const grossOrderTotals = Object.fromEntries(
    grossTotals.map((row) => [row.currency, row._sum?.subtotal ?? 0]),
  );
  const refundAmounts = Object.fromEntries(
    refundTotals.map((row) => [row.currency, row._sum?.amount ?? 0]),
  );
  const groupedRecordCount = (
    count:
      | true
      | { _all?: number }
      | undefined,
  ) => (typeof count === "object" && count !== null ? count._all ?? 0 : 0);

  const activity = getDailySeries(
    await prisma.$queryRaw<DailyCount[]>(
      Prisma.sql`
        SELECT day, SUM(count)::int AS count
        FROM (
          SELECT
            TO_CHAR("reviewedAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
            COUNT(*)::int AS count
          FROM "OrderPaymentProof"
          WHERE "status" = 'approved'
            AND "reviewedAt" >= ${range.start}
            AND "reviewedAt" < ${range.endExclusive}
          GROUP BY 1
          UNION ALL
          SELECT
            TO_CHAR("cashCollectedAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
            COUNT(*)::int AS count
          FROM "Order"
          WHERE "cashCollectedAt" >= ${range.start}
            AND "cashCollectedAt" < ${range.endExclusive}
            AND "status" <> 'cancelled'
          GROUP BY 1
        ) collections
        GROUP BY day
        ORDER BY day
      `,
    ),
    range,
  );

  const rows: AnalyticsRow[] = [
    ...approvedProofs.map((proof) => ({
      id: `proof-${proof.id}`,
      label: `Payment #${proof.id.slice(-8).toUpperCase()}`,
      detail: `${proof.method.replace("_", " ")} · order #${proof.orderId.slice(-8).toUpperCase()}`,
      indicator: "Approved receipt",
      metric: `${proof.amount.toLocaleString("en-RW")} ${proof.currency}`,
      href: `/super-admin/payments/payment-proofs`,
    })),
    ...cashCollections.map((order) => ({
      id: `cash-${order.id}`,
      label: `#${order.id.slice(-8).toUpperCase()}`,
      detail: `${order.customer.name} · ${order.customer.email}${order.cashCollectionReference ? ` · ${order.cashCollectionReference}` : ""}`,
      indicator: "Cash collected",
      metric: `${order.subtotal.toLocaleString("en-RW")} ${order.currency}`,
      href: `/super-admin/records/orders/${encodeURIComponent(order.id)}`,
    })),
  ];

  return {
    title,
    description: `Verified and recorded marketplace collections · ${formatRangeLabel(range)}`,
    notice:
      "Revenue includes approved payment proofs and recorded cash collections. Order subtotals are gross activity, not proof of collection.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "Approved receipts",
        value: approvedTotals.reduce(
          (sum, row) => sum + groupedRecordCount(row._count),
          0,
        ),
        displayValue: formatTotals(proofTotals),
        detail: "Approved payment proofs",
        tone: "green",
        href: "/super-admin/payments/payment-proofs?status=approved",
      },
      {
        label: "Cash collected",
        value: cashTotals.reduce(
          (sum, row) => sum + groupedRecordCount(row._count),
          0,
        ),
        displayValue: formatTotals(collectedCashTotals),
        detail: "Recorded non-cancelled COD collections",
        tone: "blue",
        href: "/super-admin/orders",
      },
      {
        label: "Gross order value",
        value: grossTotals.reduce(
          (sum, row) => sum + groupedRecordCount(row._count),
          0,
        ),
        displayValue: formatTotals(grossOrderTotals),
        detail: "All non-cancelled order subtotals; not verified collection",
        tone: "yellow",
        href: "/super-admin/orders",
      },
      {
        label: "Refunds processed",
        value: processedRefunds,
        displayValue: formatTotals(refundAmounts),
        detail: `${processedRefunds} refunds marked refunded in this period`,
        tone: "red",
        href: "/super-admin/orders/returns-refund-requests",
      },
    ],
    columns: ["Collection", "Details", "Source", "Amount"],
    rows: rows.sort((a, b) => b.id.localeCompare(a.id)).slice(0, reportRowLimit),
    activity,
    activityTitle: "Verified daily collections",
    activityDescription: "Approved receipts and recorded cash collections",
    activityUnit: "collections",
  };
}

async function getGeographicReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);
  const [
    orders,
    totalMerchants,
    shopsWithCoordinates,
    shops,
    geocodedApplications,
  ] = await prisma.$transaction([
    prisma.order.findMany({
      where: { createdAt: { gte: range.start, lt: range.endExclusive } },
      select: {
        id: true,
        deliveryZone: true,
        deliveryAddress: true,
        deliveryLatitude: true,
        deliveryLongitude: true,
        subtotal: true,
        currency: true,
        createdAt: true,
        customer: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.merchantShop.count(),
    prisma.merchantShop.count({
      where: {
        latitude: { not: null },
        longitude: { not: null },
      },
    }),
    prisma.merchantShop.findMany({
      where: {
        latitude: { not: null },
        longitude: { not: null },
      },
      select: { id: true, name: true, latitude: true, longitude: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.merchantKyc.findMany({
      where: {
        status: { in: [MerchantKycStatus.pending, MerchantKycStatus.approved] },
        geocodedAddress: { not: null },
        geocodedLatitude: { not: null },
        geocodedLongitude: { not: null },
      },
      select: {
        id: true,
        businessName: true,
        businessAddress: true,
        geocodedAddress: true,
        geocodedLatitude: true,
        geocodedLongitude: true,
      },
      orderBy: { geocodedAt: "desc" },
      take: 200,
    }),
  ]);
  const mapLocations: GeocodedMapPoint[] = [
    ...orders.flatMap((order) =>
      order.deliveryLatitude !== null && order.deliveryLongitude !== null
        ? [{
            id: `delivery-${order.id}`,
            label: `Delivery #${order.id.slice(-8).toUpperCase()}`,
            latitude: order.deliveryLatitude,
            longitude: order.deliveryLongitude,
            kind: "delivery" as const,
          }]
        : [],
    ),
    ...shops.flatMap((shop) =>
      shop.latitude !== null && shop.longitude !== null
        ? [{
            id: `shop-${shop.id}`,
            label: shop.name,
            latitude: shop.latitude,
            longitude: shop.longitude,
            kind: "shop" as const,
          }]
        : [],
    ),
    ...geocodedApplications.flatMap((application) =>
      application.geocodedAddress === application.businessAddress &&
      application.geocodedLatitude !== null &&
      application.geocodedLongitude !== null
        ? [{
            id: `merchant-${application.id}`,
            label: application.businessName,
            latitude: application.geocodedLatitude,
            longitude: application.geocodedLongitude,
            kind: "merchant" as const,
          }]
        : [],
    ).slice(0, 100),
  ];

  const [deliveryZoneTotals, totalOrdersInRange] = await prisma.$transaction([
    prisma.order.groupBy({
      by: ["deliveryZone"],
      where: { createdAt: { gte: range.start, lt: range.endExclusive } },
      orderBy: { deliveryZone: "asc" },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: { createdAt: { gte: range.start, lt: range.endExclusive } },
    }),
  ]);
  const zoneCount = (zone: "kigali" | "outside_kigali" | "international") => {
    const count = deliveryZoneTotals.find(
      (row) => row.deliveryZone === zone,
    )?._count;
    return typeof count === "object" && count !== null
      ? count._all ?? 0
      : 0;
  };
  const dailyZones = getDailySeries(
    await prisma.$queryRaw<DailyCount[]>(
      Prisma.sql`
        SELECT
          TO_CHAR("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS count
        FROM "Order"
        WHERE "createdAt" >= ${range.start}
          AND "createdAt" < ${range.endExclusive}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ),
    range,
  );

  return {
    title,
    description: `Delivery zones and merchant locations · ${formatRangeLabel(range)}`,
    notice:
      "The map samples up to 100 recent delivery points, 100 shops, and 100 currently Photon-geocoded merchant addresses. KYC addresses are sent to Photon only after a Super Admin confirms each lookup; matches are approximate and must be verified. No missing coordinates are inferred.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "Kigali deliveries",
        value: zoneCount("kigali"),
        detail: "Orders in the Kigali zone",
        tone: "blue",
        href: "/super-admin/delivery/delivery-fees",
      },
      {
        label: "Outside Kigali",
        value: zoneCount("outside_kigali"),
        detail: "Orders outside Kigali",
        tone: "green",
        href: "/super-admin/orders/shipped-orders",
      },
      {
        label: "International",
        value: zoneCount("international"),
        detail: "International delivery orders",
        tone: "yellow",
        href: "/super-admin/orders",
      },
      {
        label: "Merchant locations",
        value: totalMerchants,
        detail: `${shopsWithCoordinates} shops have coordinates`,
        tone: "blue",
        href: "/super-admin/merchants/merchant-locations",
      },
    ],
    columns: ["Order", "Customer / Address", "Delivery zone", "Order value"],
    rows: orders.slice(0, reportRowLimit).map((order) => ({
      id: order.id,
      label: `#${order.id.slice(-8).toUpperCase()}`,
      detail: `${order.customer.name} · ${order.deliveryAddress}${order.deliveryLatitude !== null && order.deliveryLongitude !== null ? " · coordinates recorded" : ""}`,
      indicator: order.deliveryZone
        ? order.deliveryZone.replace("_", " ")
        : "Not specified",
      metric: `${order.subtotal.toLocaleString("en-RW")} ${order.currency}`,
      href: `/super-admin/records/orders/${encodeURIComponent(order.id)}`,
    })),
    activity: dailyZones,
    activityTitle: "Daily geographic activity",
    activityDescription: `${totalOrdersInRange.toLocaleString("en-RW")} orders created in this period`,
    mapLocations,
  };
}

async function getWebsiteTrafficReport(
  title: string,
  callbackUrl: string,
  range: AnalyticsDateRange,
): Promise<SuperAdminAnalyticsReport> {
  await requireSuperAdminPageUser(callbackUrl);
  const [totals, paths, dailyRows] = await prisma.$transaction([
    prisma.$queryRaw<
      { pageViews: number; uniqueVisitors: number; signedInUsers: number; trackedRoutes: number }[]
    >(
      Prisma.sql`
        SELECT
          COUNT(*)::int AS "pageViews",
          COUNT(DISTINCT "visitorHash")::int AS "uniqueVisitors",
          COUNT(DISTINCT "userId")::int AS "signedInUsers",
          COUNT(DISTINCT "path")::int AS "trackedRoutes"
        FROM "WebsiteVisit"
        WHERE "createdAt" >= ${range.start}
          AND "createdAt" < ${range.endExclusive}
      `,
    ),
    prisma.$queryRaw<
      { path: string; views: number; uniqueVisitors: number; referrers: string | null }[]
    >(
      Prisma.sql`
        SELECT
          "path",
          COUNT(*)::int AS views,
          COUNT(DISTINCT "visitorHash")::int AS "uniqueVisitors",
          STRING_AGG(DISTINCT "referrerHost", ', ') AS referrers
        FROM "WebsiteVisit"
        WHERE "createdAt" >= ${range.start}
          AND "createdAt" < ${range.endExclusive}
        GROUP BY "path"
        ORDER BY views DESC, "path" ASC
        LIMIT ${reportRowLimit}
      `,
    ),
    prisma.$queryRaw<DailyCount[]>(
      Prisma.sql`
        SELECT
          TO_CHAR("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS count
        FROM "WebsiteVisit"
        WHERE "createdAt" >= ${range.start}
          AND "createdAt" < ${range.endExclusive}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ),
  ]);
  const [summary] = totals;
  const daily = getDailySeries(dailyRows, range);

  return {
    title,
    description: `Privacy-safe first-party page traffic · ${formatRangeLabel(range)}`,
    notice:
      "Traffic is collected only after this release deploys. It stores hashed visitor identifiers and paths; it does not store raw IP addresses.",
    rangeLabel: formatRangeLabel(range),
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "Page views",
        value: summary?.pageViews ?? 0,
        detail: "First-party visits in this period",
        tone: "blue",
        href: "/super-admin/analytics/website-traffic",
      },
      {
        label: "Unique visitors",
        value: summary?.uniqueVisitors ?? 0,
        detail: "Approximate, privacy-safe hash-based",
        tone: "green",
        href: "/super-admin/analytics/website-traffic",
      },
      {
        label: "Signed-in users",
        value: summary?.signedInUsers ?? 0,
        detail: "Known accounts with recorded visits",
        tone: "yellow",
        href: "/super-admin/users",
      },
      {
        label: "Tracked routes",
        value: summary?.trackedRoutes ?? 0,
        detail: "Distinct application paths",
        tone: "blue",
        href: "/super-admin/analytics/website-traffic",
      },
    ],
    columns: ["Page", "Referrer", "Visitors", "Views"],
    rows: paths.map((row, index) => ({
      id: `${index}-${row.path}`,
      label: row.path.length > 70 ? `${row.path.slice(0, 67)}…` : row.path,
      detail: `${row.views} page views`,
      indicator: row.referrers
        ? row.referrers.slice(0, 160)
        : "Direct or unknown",
      metric: row.uniqueVisitors.toLocaleString("en-RW"),
      href: row.path,
    })),
    activity: daily,
    activityTitle: "Daily page views",
    activityDescription: "Recorded first-party visits per day",
    activityUnit: "views",
  };
}

export async function getSuperAdminMostViewedProducts(
  range: AnalyticsDateRange,
) {
  await requireSuperAdminPageUser(
    "/super-admin/analytics/most-viewed-products",
  );
  const views = await prisma.productView.findMany({
    where: {
      viewedAt: {
        gte: range.start,
        lt: range.endExclusive,
      },
    },
    select: {
      productId: true,
      viewerId: true,
      product: {
        select: {
          name: true,
          ownerId: true,
          category: true,
          isPublished: true,
        },
      },
    },
  });

  const byProduct = new Map<
    string,
    {
      name: string;
      category: string;
      ownerId: string | null;
      isPublished: boolean;
      views: number;
      viewers: Set<string>;
    }
  >();
  for (const view of views) {
    const row = byProduct.get(view.productId) ?? {
      name: view.product.name,
      category: view.product.category,
      ownerId: view.product.ownerId,
      isPublished: view.product.isPublished,
      views: 0,
      viewers: new Set<string>(),
    };
    row.views += 1;
    if (view.viewerId) row.viewers.add(view.viewerId);
    byProduct.set(view.productId, row);
  }

  return {
    totalViews: views.length,
    uniqueAuthenticatedViewers: new Set(
      views.flatMap((view) => (view.viewerId ? [view.viewerId] : [])),
    ).size,
    products: [...byProduct.entries()]
      .map(([id, row]) => ({
        id,
        name: row.name,
        category: row.category,
        ownerId: row.ownerId,
        isPublished: row.isPublished,
        views: row.views,
        authenticatedViewers: row.viewers.size,
      }))
      .sort(
        (a, b) =>
          b.views - a.views ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 100),
  };
}

export async function getSuperAdminAnalyticsReport(
  path: string[],
  title: string,
  range: AnalyticsDateRange = getDefaultAnalyticsDateRange(),
): Promise<SuperAdminAnalyticsReport | null> {
  const callbackUrl = `/super-admin/${path.join("/")}`;
  const report = path[1];

  if (!report || report === "sales-analytics") {
    return getOrdersReport(title, callbackUrl, range);
  }
  if (
    report === "product-analytics" ||
    report === "best-selling-products" ||
    report === "category-performance"
  ) {
    return getProductReport(title, callbackUrl, range);
  }
  if (report === "merchant-analytics") {
    return getMerchantReport(title, callbackUrl, range);
  }
  if (report === "customer-analytics") {
    return getCustomerReport(title, callbackUrl, range);
  }
  if (report === "revenue-analytics") {
    return getRevenueReport(title, callbackUrl, range);
  }
  if (report === "geographic-analytics") {
    return getGeographicReport(title, callbackUrl, range);
  }
  if (report === "website-traffic") {
    return getWebsiteTrafficReport(title, callbackUrl, range);
  }
  return null;
}
