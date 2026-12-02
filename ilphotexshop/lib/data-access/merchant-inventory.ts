import "server-only";

import { ProductStockMovementType, UserRole } from "@prisma/client";
import type { User } from "@prisma/client";
import { AuthorizationDeniedError } from "@/lib/authorization";
import { getLowStockThreshold } from "@/lib/commerce/pricing";
import { prisma } from "@/lib/prisma";

type MerchantActor = Pick<User, "id" | "role">;

export type MerchantInventoryProduct = {
  id: string;
  sku: string | null;
  name: string;
  image: string;
  category: string;
  stockQuantity: number;
  lowStockThreshold: number;
  isPublished: boolean;
  updatedAt: Date;
  isLowStock: boolean;
};

export type MerchantStockMovement = {
  id: string;
  orderId: string | null;
  productName: string;
  type: ProductStockMovementType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string;
  actor: { name: string; email: string } | null;
  createdAt: Date;
};

export async function getMerchantInventory(
  actor: MerchantActor,
): Promise<MerchantInventoryProduct[]> {
  if (actor.role !== UserRole.seller) throw new AuthorizationDeniedError();
  const products = await prisma.product.findMany({
    where: { ownerId: actor.id },
    select: {
      id: true,
      sku: true,
      name: true,
      image: true,
      categoryInfo: { select: { name: true, lowStockThreshold: true } },
      stockQuantity: true,
      lowStockThreshold: true,
      isPublished: true,
      updatedAt: true,
    },
    orderBy: [{ stockQuantity: "asc" }, { name: "asc" }],
  });
  return products.map(({ categoryInfo, ...product }) => {
    const threshold = getLowStockThreshold(
      product.lowStockThreshold,
      categoryInfo.lowStockThreshold,
    );
    return {
      ...product,
      category: categoryInfo.name,
      lowStockThreshold: threshold,
      isLowStock: product.stockQuantity > 0 && product.stockQuantity <= threshold,
    };
  });
}

export async function getMerchantStockMovements(
  actor: MerchantActor,
  options: {
    page?: number;
    limit?: number;
    type?: ProductStockMovementType;
  } = {},
): Promise<{
  movements: MerchantStockMovement[];
  page: number;
  pageCount: number;
  total: number;
}> {
  if (actor.role !== UserRole.seller) throw new AuthorizationDeniedError();
  const limit = Math.max(1, Math.min(options.limit ?? 50, 100));
  const where = {
    product: { is: { ownerId: actor.id } },
    ...(options.type ? { type: options.type } : {}),
  };
  const result = await prisma.$transaction(async (transaction) => {
    const total = await transaction.productStockMovement.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(1, Math.floor(options.page ?? 1)), pageCount);
    const movements = await transaction.productStockMovement.findMany({
      where,
      select: {
        id: true,
        orderId: true,
        productName: true,
        type: true,
        quantityChange: true,
        quantityBefore: true,
        quantityAfter: true,
        reason: true,
        actor: { select: { name: true, email: true } },
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      skip: (page - 1) * limit,
    });
    return { movements, page, pageCount, total };
  });
  return result;
}
