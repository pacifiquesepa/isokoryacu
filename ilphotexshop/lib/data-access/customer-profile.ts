import "server-only";

import { Prisma, UserRole } from "@prisma/client";
import type { User } from "@prisma/client";
import { AuthorizationDeniedError } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

type CustomerActor = Pick<User, "id" | "role">;

function assertCustomer(actor: CustomerActor) {
  if (actor.role !== UserRole.customer) {
    throw new AuthorizationDeniedError();
  }
}

export async function getCustomerProfile(actor: CustomerActor) {
  assertCustomer(actor);
  const rows = await prisma.$queryRaw<{
    name: string;
    email: string;
    phone: string | null;
    createdAt: Date;
    profileImageMime: string | null;
    emailVerifiedAt: Date | null;
  }[]>(Prisma.sql`
    SELECT "name", "email", "phone", "createdAt",
           "profileImageMime", "emailVerifiedAt"
    FROM "User"
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "isActive" = true
      AND "isSuspended" = false
      AND "isAnonymized" = false
    LIMIT 1
  `);
  return rows[0] ?? null;
}

export async function getCustomerProfilePhoto(actor: CustomerActor) {
  assertCustomer(actor);
  const rows = await prisma.$queryRaw<{
    profileImageData: Uint8Array | null;
    profileImageMime: string | null;
  }[]>(Prisma.sql`
    SELECT "profileImageData", "profileImageMime"
    FROM "User"
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "isActive" = true
      AND "isSuspended" = false
      AND "isAnonymized" = false
    LIMIT 1
  `);
  return rows[0] ?? null;
}

export async function updateCustomerProfilePhoto(
  actor: CustomerActor,
  imageData: Uint8Array,
  mimeType: "image/jpeg" | "image/png" | "image/webp",
) {
  assertCustomer(actor);
  const updated = await prisma.$executeRaw(Prisma.sql`
    UPDATE "User"
    SET "profileImageData" = ${imageData},
        "profileImageMime" = ${mimeType},
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "isActive" = true
      AND "isSuspended" = false
      AND "isAnonymized" = false
  `);
  return updated === 1;
}

export async function deleteCustomerProfilePhoto(actor: CustomerActor) {
  assertCustomer(actor);
  const updated = await prisma.$executeRaw(Prisma.sql`
    UPDATE "User"
    SET "profileImageData" = NULL,
        "profileImageMime" = NULL,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "isActive" = true
      AND "isSuspended" = false
      AND "isAnonymized" = false
  `);
  return updated === 1;
}

export async function saveCustomerEmailVerificationCode(
  actor: CustomerActor,
  codeHash: string,
  expiresAt: Date,
) {
  assertCustomer(actor);
  const updated = await prisma.$executeRaw(Prisma.sql`
    UPDATE "User"
    SET "emailVerificationCodeHash" = ${codeHash},
        "emailVerificationCodeExpiresAt" = ${expiresAt},
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "isActive" = true
      AND "isSuspended" = false
      AND "isAnonymized" = false
      AND "emailVerifiedAt" IS NULL
  `);
  return updated === 1;
}

export async function clearCustomerEmailVerificationCode(
  actor: CustomerActor,
  codeHash: string,
) {
  assertCustomer(actor);
  await prisma.$executeRaw(Prisma.sql`
    UPDATE "User"
    SET "emailVerificationCodeHash" = NULL,
        "emailVerificationCodeExpiresAt" = NULL,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "emailVerificationCodeHash" = ${codeHash}
  `);
}

export async function verifyCustomerEmail(
  actor: CustomerActor,
  codeHash: string,
) {
  assertCustomer(actor);
  const now = new Date();
  const updated = await prisma.$executeRaw(Prisma.sql`
    UPDATE "User"
    SET "emailVerifiedAt" = ${now},
        "emailVerificationCodeHash" = NULL,
        "emailVerificationCodeExpiresAt" = NULL,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${actor.id}
      AND "role" = ${UserRole.customer}::"UserRole"
      AND "isActive" = true
      AND "isSuspended" = false
      AND "isAnonymized" = false
      AND "emailVerifiedAt" IS NULL
      AND "emailVerificationCodeHash" = ${codeHash}
      AND "emailVerificationCodeExpiresAt" > ${now}
  `);
  return updated === 1;
}

export async function updateCustomerProfile(
  actor: CustomerActor,
  input: { name: string; phone: string | null },
) {
  assertCustomer(actor);
  const updated = await prisma.$executeRaw(
    Prisma.sql`
      UPDATE "User"
      SET "name" = ${input.name},
          "phone" = ${input.phone},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${actor.id}
        AND "role" = ${UserRole.customer}::"UserRole"
        AND "isActive" = true
        AND "isSuspended" = false
        AND "isAnonymized" = false
    `,
  );
  if (updated !== 1) return null;

  return getCustomerProfile(actor);
}

export async function getCustomerPasswordHash(actor: CustomerActor) {
  assertCustomer(actor);
  const rows = await prisma.$queryRaw<{ passwordHash: string }[]>(
    Prisma.sql`
      SELECT "passwordHash"
      FROM "User"
      WHERE "id" = ${actor.id}
        AND "role" = ${UserRole.customer}::"UserRole"
        AND "isActive" = true
        AND "isSuspended" = false
        AND "isAnonymized" = false
      LIMIT 1
    `,
  );
  return rows[0]?.passwordHash ?? null;
}

export async function updateCustomerPassword(
  actor: CustomerActor,
  currentPasswordHash: string,
  nextPasswordHash: string,
) {
  assertCustomer(actor);
  const updated = await prisma.$executeRaw(
    Prisma.sql`
      UPDATE "User"
      SET "passwordHash" = ${nextPasswordHash},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${actor.id}
        AND "role" = ${UserRole.customer}::"UserRole"
        AND "passwordHash" = ${currentPasswordHash}
        AND "isActive" = true
        AND "isSuspended" = false
        AND "isAnonymized" = false
    `,
  );
  return updated === 1;
}

export async function getCustomerSettings(actor: CustomerActor) {
  assertCustomer(actor);
  const [preference, deleteRequests] = await Promise.all([
    prisma.customerPreference.findUnique({
      where: { customerId: actor.id },
    }),
    prisma.accountDeletionRequest.findMany({
      where: { customerId: actor.id },
      select: {
        id: true,
        reason: true,
        status: true,
        reviewedAt: true,
        reviewNote: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
    }),
  ]);
  return {
    language: (preference?.language === "fr" || preference?.language === "rw"
      ? preference.language
      : "en") as "en" | "fr" | "rw",
    appearance: (preference?.appearance === "dark" || preference?.appearance === "system"
      ? preference.appearance
      : "light") as "light" | "dark" | "system",
    notificationEmail: preference?.notificationEmail ?? true,
    notificationInApp: preference?.notificationInApp ?? true,
    securityAlertsEmail: preference?.securityAlertsEmail ?? true,
    deleteRequests: deleteRequests.map((request) => ({
      ...request,
      status: request.status === "approved"
        ? "approved" as const
        : request.status === "rejected"
          ? "rejected" as const
          : "pending" as const,
    })),
  };
}

export async function updateCustomerSettings(
  actor: CustomerActor,
  input: {
    language: "en" | "fr" | "rw";
    appearance: "light" | "dark" | "system";
    notificationEmail: boolean;
    notificationInApp: boolean;
    securityAlertsEmail: boolean;
  },
) {
  assertCustomer(actor);
  return prisma.customerPreference.upsert({
    where: { customerId: actor.id },
    create: { customerId: actor.id, ...input },
    update: input,
  });
}

export class CustomerDeleteRequestConflictError extends Error {
  constructor() {
    super("A delete-account request is already awaiting review");
    this.name = "CustomerDeleteRequestConflictError";
  }
}

export async function createCustomerDeleteRequest(
  actor: CustomerActor,
  input: { reason: string; password: string },
) {
  assertCustomer(actor);
  return prisma.$transaction(async (transaction) => {
    const account = await transaction.user.findUnique({
      where: { id: actor.id },
      select: { id: true, role: true, isActive: true, archivedAt: true, isSuspended: true, isAnonymized: true, passwordHash: true },
    });
    if (!account || account.role !== UserRole.customer || !account.isActive || account.archivedAt || account.isSuspended || account.isAnonymized) {
      throw new AuthorizationDeniedError();
    }
    const bcrypt = (await import("bcryptjs")).default;
    if (!(await bcrypt.compare(input.password, account.passwordHash))) {
      throw new Error("Password is incorrect");
    }
    const pending = await transaction.accountDeletionRequest.findFirst({
      where: { customerId: actor.id, status: "pending" },
      select: { id: true },
    });
    if (pending) throw new CustomerDeleteRequestConflictError();
    return transaction.accountDeletionRequest.create({
      data: { customerId: actor.id, reason: input.reason, status: "pending" },
      select: { id: true, status: true, createdAt: true },
    });
  });
}

export type CustomerWishlistItem = {
  id: string;
  savedAt: Date;
  product: {
    id: string;
    name: string;
    image: string;
    price: number;
    previousPrice: number | null;
    minimumPrice: number | null;
    maximumPrice: number | null;
    stockQuantity: number;
    rating: number;
    reviewCount: number;
    category: string;
    seller: string;
  };
};

export async function getCustomerWishlist(
  actor: CustomerActor,
): Promise<{ favorites: CustomerWishlistItem[]; recentlyViewed: (CustomerWishlistItem & { viewedAt: Date })[] }> {
  assertCustomer(actor);
  const [favorites, recentRows] = await Promise.all([
    prisma.productFavorite.findMany({
      where: { userId: actor.id, product: { isPublished: true } },
      select: {
        id: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            name: true,
            image: true,
            price: true,
            previousPrice: true,
            minimumPrice: true,
            maximumPrice: true,
            stockQuantity: true,
            rating: true,
            reviewCount: true,
            categoryInfo: { select: { name: true } },
            seller: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    prisma.productView.findMany({
      where: { viewerId: actor.id, product: { isPublished: true } },
      select: {
        id: true,
        viewedAt: true,
        product: {
          select: {
            id: true,
            name: true,
            image: true,
            price: true,
            previousPrice: true,
            minimumPrice: true,
            maximumPrice: true,
            stockQuantity: true,
            rating: true,
            reviewCount: true,
            categoryInfo: { select: { name: true } },
            seller: true,
          },
        },
      },
      orderBy: [{ viewedAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
  ]);

  const mapFavorite = (row: (typeof favorites)[number]): CustomerWishlistItem => ({
    id: row.id,
    savedAt: row.createdAt,
    product: {
      id: row.product.id,
      name: row.product.name,
      image: row.product.image,
      price: row.product.price,
      previousPrice: row.product.previousPrice,
      minimumPrice: row.product.minimumPrice,
      maximumPrice: row.product.maximumPrice,
      stockQuantity: row.product.stockQuantity,
      rating: row.product.rating,
      reviewCount: row.product.reviewCount,
      category: row.product.categoryInfo.name,
      seller: row.product.seller,
    },
  });
  const favoritesMapped = favorites.map(mapFavorite);
  const recentByProduct = new Map<string, CustomerWishlistItem & { viewedAt: Date }>();
  for (const row of recentRows) {
    if (recentByProduct.has(row.product.id)) continue;
    recentByProduct.set(row.product.id, {
      id: row.id,
      savedAt: row.viewedAt,
      viewedAt: row.viewedAt,
      product: {
        id: row.product.id,
        name: row.product.name,
        image: row.product.image,
        price: row.product.price,
        previousPrice: row.product.previousPrice,
        minimumPrice: row.product.minimumPrice,
        maximumPrice: row.product.maximumPrice,
        stockQuantity: row.product.stockQuantity,
        rating: row.product.rating,
        reviewCount: row.product.reviewCount,
        category: row.product.categoryInfo.name,
        seller: row.product.seller,
      },
    });
  }
  return { favorites: favoritesMapped, recentlyViewed: [...recentByProduct.values()] };
}
