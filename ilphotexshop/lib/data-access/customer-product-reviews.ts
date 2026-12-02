import "server-only";

import { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { CustomerProductReviewInput } from "@/lib/validation/product-reviews";

export class CustomerReviewPurchaseRequiredError extends Error {
  constructor() {
    super("A delivered purchase of this product is required to review it");
    this.name = "CustomerReviewPurchaseRequiredError";
  }
}

export async function saveCustomerProductReview(
  customerId: string,
  productId: string,
  input: CustomerProductReviewInput,
) {
  return prisma.$transaction(async (transaction) => {
    const productRows = await transaction.$queryRaw<{ id: string }[]>(
      Prisma.sql`
        SELECT "id"
        FROM "Product"
        WHERE "id" = ${productId}
        FOR UPDATE
      `,
    );
    if (!productRows.length) return null;

    const eligiblePurchase = await transaction.orderItem.findFirst({
      where: {
        productId,
        order: {
          is: {
            customerId,
            status: { in: [OrderStatus.delivered, OrderStatus.fulfilled] },
          },
        },
      },
      select: { id: true },
    });
    if (!eligiblePurchase) throw new CustomerReviewPurchaseRequiredError();

    let imageData: Uint8Array<ArrayBuffer> | null = null;
    let imageMime: string | null = null;
    let imageName: string | null = null;
    if (input.photoDataUrl) {
      const match = input.photoDataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
      if (!match) throw new Error("Invalid review photo");
      imageMime = match[1];
      const bytes = Buffer.from(match[2], "base64");
      if (bytes.length > 2_000_000) throw new Error("Review photo must be 2 MB or smaller");
      imageData = new Uint8Array(bytes);
      imageName = `review-${productId}.${imageMime === "image/png" ? "png" : imageMime === "image/webp" ? "webp" : "jpg"}`;
    }

    const review = await transaction.productReview.upsert({
      where: {
        productId_reviewerId: { productId, reviewerId: customerId },
      },
      create: {
        productId,
        reviewerId: customerId,
        rating: input.rating,
        comment: input.comment?.trim() || null,
        ...(imageData ? { imageData, imageMime, imageName } : {}),
      },
      update: {
        rating: input.rating,
        comment: input.comment?.trim() || null,
        ...(imageData ? { imageData, imageMime, imageName } : {}),
      },
      select: { id: true, rating: true, comment: true, createdAt: true },
    });
    const aggregate = await transaction.productReview.aggregate({
      where: { productId },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await transaction.product.update({
      where: { id: productId },
      data: {
        rating: aggregate._avg.rating ?? 0,
        reviewCount: aggregate._count._all,
      },
    });

    return review;
  });
}
