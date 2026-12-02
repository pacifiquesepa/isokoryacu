import "server-only";

import { FeaturedProductRequestStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createAuditChanges,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";

export class FeaturedProductRequestNotFoundError extends Error {
  constructor() {
    super("Featured product request not found");
    this.name = "FeaturedProductRequestNotFoundError";
  }
}

export class FeaturedProductRequestNotPendingError extends Error {
  constructor() {
    super("This featured product request has already been reviewed");
    this.name = "FeaturedProductRequestNotPendingError";
  }
}

export class FeaturedProductRequestProductUnavailableError extends Error {
  constructor() {
    super("Only published products can be approved for featured placement");
    this.name = "FeaturedProductRequestProductUnavailableError";
  }
}

export async function createFeaturedProductRequest(
  merchantId: string,
  productId: string,
  reason?: string,
) {
  return prisma.$transaction(async (transaction) => {
    const product = await transaction.product.findFirst({
      where: { id: productId, ownerId: merchantId },
      select: {
        id: true,
        isPublished: true,
        isFeatured: true,
        archivedAt: true,
      },
    });
    if (!product) return { type: "not_found" as const };
    if (!product.isPublished || product.archivedAt) {
      return { type: "unavailable" as const };
    }
    if (product.isFeatured) return { type: "already_featured" as const };

    const existing = await transaction.featuredProductRequest.findFirst({
      where: {
        productId: product.id,
        status: FeaturedProductRequestStatus.pending,
      },
      select: { id: true },
    });
    if (existing) return { type: "pending" as const };

    const request = await transaction.featuredProductRequest.create({
      data: {
        productId: product.id,
        merchantId,
        reason: reason || null,
      },
      select: { id: true, status: true, createdAt: true },
    });
    return { type: "created" as const, request };
  });
}

export async function reviewFeaturedProductRequest(
  requestId: string,
  reviewerId: string,
  status: "approved" | "rejected",
  reviewNote?: string,
) {
  return prisma.$transaction(async (transaction) => {
    const request = await transaction.featuredProductRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        productId: true,
        merchantId: true,
        status: true,
        product: {
          select: {
            id: true,
            name: true,
            isFeatured: true,
            isPublished: true,
            archivedAt: true,
          },
        },
      },
    });
    if (!request) throw new FeaturedProductRequestNotFoundError();
    if (request.status !== FeaturedProductRequestStatus.pending) {
      throw new FeaturedProductRequestNotPendingError();
    }
    if (
      status === "approved" &&
      (!request.product.isPublished || request.product.archivedAt)
    ) {
      throw new FeaturedProductRequestProductUnavailableError();
    }

    if (status === "approved" && !request.product.isFeatured) {
      await transaction.product.update({
        where: { id: request.productId },
        data: { isFeatured: true },
      });
      await recordMerchantActivityAudit(transaction, {
        merchantId: request.merchantId,
        actorId: reviewerId,
        entityType: "product",
        entityId: request.productId,
        entityLabel: request.product.name,
        action: "featured_by_admin",
        details: {
          changedFields: ["isFeatured"],
          changes: createAuditChanges(
            { isFeatured: false },
            { isFeatured: true },
            ["isFeatured"],
          ),
        },
      });
    }

    return transaction.featuredProductRequest.update({
      where: { id: request.id },
      data: {
        status:
          status === "approved"
            ? FeaturedProductRequestStatus.approved
            : FeaturedProductRequestStatus.rejected,
        reviewNote: reviewNote || null,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
      },
      select: { id: true, productId: true, status: true },
    });
  });
}

export function isFeaturedRequestUniqueViolation(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
