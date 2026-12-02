import type { Prisma } from "@prisma/client";

export type MerchantProductFilter =
  | "all"
  | "published"
  | "unpublished"
  | "out-of-stock"
  | "draft"
  | "pending"
  | "scheduled"
  | "rejected"
  | "hidden"
  | "featured"
  | "archived";

export function getMerchantProductFilterWhere(
  ownerId: string,
  filter: MerchantProductFilter,
): Prisma.ProductWhereInput {
  if (filter === "archived") {
    return { ownerId, archivedAt: { not: null } };
  }

  const activeProducts: Prisma.ProductWhereInput = {
    ownerId,
    archivedAt: null,
  };
  switch (filter) {
    case "published":
      return { ...activeProducts, isPublished: true };
    case "unpublished":
      return { ...activeProducts, isPublished: false };
    case "out-of-stock":
      return { ...activeProducts, stockQuantity: 0 };
    case "draft":
    case "pending":
    case "scheduled":
    case "rejected":
    case "hidden":
      return { ...activeProducts, moderationStatus: filter };
    case "featured":
      return { ...activeProducts, isFeatured: true, isPublished: true };
    default:
      return activeProducts;
  }
}
