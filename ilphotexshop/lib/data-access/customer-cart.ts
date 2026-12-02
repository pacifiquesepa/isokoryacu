import "server-only";

import { Prisma } from "@prisma/client";
import type {
  CustomerCartData,
  CustomerCartSnapshot,
} from "@/lib/customer-cart-types";
import { getPublishedProductsByIds } from "@/lib/data-access/products";
import { prisma } from "@/lib/prisma";

type CustomerCartRow = {
  productId: string;
  quantity: number;
  isSavedForLater: boolean;
};

export async function getCustomerCart(
  customerId: string,
): Promise<CustomerCartData> {
  const rows = await prisma.$queryRaw<CustomerCartRow[]>(
    Prisma.sql`
      SELECT "productId", "quantity", "isSavedForLater"
      FROM "CustomerCartItem"
      WHERE "customerId" = ${customerId}
      ORDER BY "updatedAt" ASC, "productId" ASC
    `,
  );
  const products = await getPublishedProductsByIds(
    rows.map((row) => row.productId),
  );
  const productsById = new Map(products.map((product) => [product.id, product]));
  const items: CustomerCartData["items"] = [];
  const savedForLater: CustomerCartData["savedForLater"] = [];

  for (const row of rows) {
    const product = productsById.get(row.productId);
    if (
      !product ||
      (product.minimumPrice !== null && product.maximumPrice !== null)
    ) {
      continue;
    }
    const quantity = row.isSavedForLater
      ? row.quantity
      : Math.min(
          row.quantity,
          Math.max(1, Math.min(product.stockQuantity ?? 100, 100)),
        );
    const entry = { productId: row.productId, quantity, product };
    (row.isSavedForLater ? savedForLater : items).push(entry);
  }

  return { items, savedForLater };
}

export async function replaceCustomerCart(
  customerId: string,
  snapshot: CustomerCartSnapshot,
): Promise<CustomerCartData> {
  const allEntries = [
    ...snapshot.items.map((entry) => ({ ...entry, isSavedForLater: false })),
    ...snapshot.savedForLater.map((entry) => ({ ...entry, isSavedForLater: true })),
  ];
  const products = allEntries.length
    ? await prisma.product.findMany({
        where: {
          id: { in: allEntries.map((entry) => entry.productId) },
          isPublished: true,
        },
        select: {
          id: true,
          stockQuantity: true,
          minimumPrice: true,
          maximumPrice: true,
        },
      })
    : [];
  const eligibleProducts = products.filter(
    (product) =>
      product.minimumPrice === null || product.maximumPrice === null,
  );
  const productsById = new Map(
    eligibleProducts.map((product) => [product.id, product]),
  );
  const publishedIds = new Set(productsById.keys());
  const removedProductIds = [
    ...new Set(
      allEntries
        .filter((entry) => !publishedIds.has(entry.productId))
        .map((entry) => entry.productId),
    ),
  ];
  const validEntries = allEntries.flatMap((entry) => {
    const product = productsById.get(entry.productId);
    if (!product) return [];
    const quantity = entry.isSavedForLater
      ? entry.quantity
      : Math.min(
          entry.quantity,
          Math.max(1, Math.min(product.stockQuantity, 100)),
        );
    return [{ ...entry, quantity }];
  });

  await prisma.$transaction(
    async (transaction) => {
      await transaction.$executeRaw(
        Prisma.sql`DELETE FROM "CustomerCartItem" WHERE "customerId" = ${customerId}`,
      );
      if (!validEntries.length) return;

      const values = validEntries.map(
        (entry) =>
          Prisma.sql`(${customerId}, ${entry.productId}, ${entry.quantity}, ${entry.isSavedForLater}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      );
      await transaction.$executeRaw(
        Prisma.sql`
          INSERT INTO "CustomerCartItem"
            ("customerId", "productId", "quantity", "isSavedForLater", "createdAt", "updatedAt")
          VALUES ${Prisma.join(values)}
        `,
      );
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return { ...(await getCustomerCart(customerId)), removedProductIds };
}

export async function clearCustomerCart(customerId: string) {
  await prisma.$executeRaw(
    Prisma.sql`
      DELETE FROM "CustomerCartItem"
      WHERE "customerId" = ${customerId}
        AND "isSavedForLater" = false
    `,
  );
}
