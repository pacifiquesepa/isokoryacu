import "server-only";

import { MerchantFulfillmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type MerchantSubOrderSummary = {
  id: string;
  orderId: string;
  sellerId: string;
  sellerName: string;
  subtotal: number;
  createdAt: Date;
  fulfillmentStatus: MerchantFulfillmentStatus;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  notes: string | null;
};

export async function getMerchantSubOrdersByOrderIds(
  orderIds: string[],
  sellerId?: string,
) {
  if (!orderIds.length) return new Map<string, MerchantSubOrderSummary[]>();

  const sellerFilter = sellerId
    ? Prisma.sql`AND subOrder."sellerId" = ${sellerId}`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<MerchantSubOrderSummary[]>(
    Prisma.sql`
      SELECT
        subOrder."id",
        subOrder."orderId",
        subOrder."sellerId",
        COALESCE(
          (
            SELECT item."sellerName"
            FROM "OrderItem" AS item
            WHERE item."subOrderId" = subOrder."id"
            ORDER BY item."createdAt" ASC
            LIMIT 1
          ),
          seller."name"
        ) AS "sellerName",
        subOrder."subtotal",
        subOrder."createdAt",
        COALESCE(fulfillment."status"::text, 'pending') AS "fulfillmentStatus",
        fulfillment."carrier",
        fulfillment."trackingNumber",
        fulfillment."shippedAt",
        fulfillment."deliveredAt",
        fulfillment."notes"
      FROM "MerchantSubOrder" AS subOrder
      JOIN "User" AS seller ON seller."id" = subOrder."sellerId"
      LEFT JOIN "MerchantOrderFulfillment" AS fulfillment
        ON fulfillment."subOrderId" = subOrder."id"
      WHERE subOrder."orderId" IN (${Prisma.join(orderIds)})
        ${sellerFilter}
      ORDER BY subOrder."createdAt" ASC, subOrder."id" ASC
    `,
  );
  const result = new Map<string, MerchantSubOrderSummary[]>();
  for (const row of rows) {
    const orders = result.get(row.orderId) ?? [];
    orders.push(row);
    result.set(row.orderId, orders);
  }
  return result;
}
