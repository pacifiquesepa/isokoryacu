import "server-only";

import { randomUUID } from "node:crypto";
import {
  MerchantKycAuditAction,
  MerchantKycStatus,
  MarketingBannerPlacement,
  Prisma,
  ProductModerationStatus,
  UserRole,
} from "@prisma/client";
import type { User } from "@prisma/client";
import { AuthorizationDeniedError } from "@/lib/authorization";
import type { MerchantKycDocumentInput } from "@/lib/http/merchant-kyc-document";
import { defaultMerchantBusinessHours } from "@/lib/merchant-shop";
import { prisma } from "@/lib/prisma";
import {
  createAuditChanges,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";
import type { MerchantShopProfileUpdateInput } from "@/lib/validation/merchant-shop";
import { merchantBusinessHoursSchema } from "@/lib/validation/merchant-shop";

type MerchantActor = Pick<User, "id" | "name" | "email" | "role"> & {
  actorId?: string;
};
type ShopImage = { bytes: Uint8Array<ArrayBuffer>; mimeType: string } | null;
type VerificationRecord = {
  status: MerchantKycStatus | null;
  ownerFullName: string | null;
  reviewReason: string | null;
  taxId: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
} | null;

const merchantShopReverificationReason =
  "Shop business name or address changed; re-verification is required.";

const merchantShopProfileSelect = {
  id: true,
  merchantId: true,
  name: true,
  slug: true,
  businessCategory: true,
  description: true,
  phone: true,
  email: true,
  businessAddress: true,
  country: true,
  province: true,
  district: true,
  sector: true,
  cell: true,
  village: true,
  latitude: true,
  longitude: true,
  businessHours: true,
  logoMimeType: true,
  bannerMimeType: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MerchantShopSelect;

type MerchantShopProfileRecord = Prisma.MerchantShopGetPayload<{
  select: typeof merchantShopProfileSelect;
}>;

function getVerificationStatus(
  status: MerchantKycStatus | null | undefined,
): "pending" | "approved" | "not_submitted" {
  if (status === MerchantKycStatus.approved) return "approved";
  if (status === MerchantKycStatus.pending) return "pending";
  return "not_submitted";
}

export type MerchantShopMediaUpdate = {
  logo?: ShopImage;
  banner?: ShopImage;
};

export type MerchantShopReverificationSubmission = {
  ownerFullName: string;
  taxId: string | null;
  registrationDocument: MerchantKycDocumentInput;
  identityDocument: MerchantKycDocumentInput;
};

export class MerchantShopReverificationDocumentsRequiredError extends Error {
  constructor() {
    super("Updated registration and owner identity documents are required");
    this.name = "MerchantShopReverificationDocumentsRequiredError";
  }
}

export class MerchantShopReverificationNotRequiredError extends Error {
  constructor() {
    super("Re-verification documents were submitted without a required profile change");
    this.name = "MerchantShopReverificationNotRequiredError";
  }
}

function assertMerchant(actor: MerchantActor) {
  if (actor.role !== UserRole.seller) {
    throw new AuthorizationDeniedError();
  }
}

function makeShopSlug(name: string, merchantId: string) {
  const namePart =
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 120) || "shop";
  return `${namePart}-${merchantId.toLowerCase()}`.slice(0, 220);
}

function toProfileView(
  shop: MerchantShopProfileRecord,
  verification: VerificationRecord,
  reverificationRequested = false,
) {
  return {
    id: shop.id,
    merchantId: shop.merchantId,
    name: shop.name,
    slug: shop.slug,
    businessCategory: shop.businessCategory,
    description: shop.description,
    phone: shop.phone,
    email: shop.email,
    businessAddress: shop.businessAddress,
    country: shop.country,
    province: shop.province,
    district: shop.district,
    sector: shop.sector,
    cell: shop.cell,
    village: shop.village,
    latitude: shop.latitude,
    longitude: shop.longitude,
    businessHours: merchantBusinessHoursSchema.parse(shop.businessHours),
    hasLogo: Boolean(shop.logoMimeType),
    hasBanner: Boolean(shop.bannerMimeType),
    ownerFullName: verification?.ownerFullName ?? null,
    taxId: verification?.taxId ?? null,
    verificationStatus: getVerificationStatus(verification?.status),
    reverificationRequired:
      verification?.status === MerchantKycStatus.pending &&
      verification.reviewReason === merchantShopReverificationReason,
    reviewReason: verification?.reviewReason ?? null,
    submittedAt: verification?.submittedAt ?? null,
    reviewedAt: verification?.reviewedAt ?? null,
    reverificationRequested,
    createdAt: shop.createdAt,
    updatedAt: shop.updatedAt,
  };
}

export async function getMerchantShopProfile(actor: MerchantActor) {
  assertMerchant(actor);
  const verification = await prisma.merchantKyc.findUnique({
    where: { userId: actor.id },
    select: {
      status: true,
      ownerFullName: true,
      businessName: true,
      businessAddress: true,
      taxId: true,
      reviewReason: true,
      submittedAt: true,
      reviewedAt: true,
    },
  });
  const initialName = verification?.businessName ?? actor.name;
  const shop = await prisma.merchantShop.upsert({
    where: { merchantId: actor.id },
    create: {
      merchantId: actor.id,
      name: initialName,
      slug: makeShopSlug(initialName, actor.id),
      businessCategory: "Other",
      description: null,
      phone: null,
      email: actor.email,
      businessAddress: verification?.businessAddress ?? "",
      businessHours: defaultMerchantBusinessHours,
    },
    update: {},
    select: merchantShopProfileSelect,
  });
  return toProfileView(shop, verification ?? null);
}

export async function updateMerchantShopProfile(
  actor: MerchantActor,
  input: MerchantShopProfileUpdateInput,
  media: MerchantShopMediaUpdate,
  reverification?: MerchantShopReverificationSubmission,
) {
  assertMerchant(actor);
  const verification = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw(
      Prisma.sql`
        SELECT "id"
        FROM "MerchantKyc"
        WHERE "userId" = ${actor.id}
        FOR UPDATE
      `,
    );
    const currentVerification = await transaction.merchantKyc.findUnique({
      where: { userId: actor.id },
      select: {
        id: true,
        status: true,
        ownerFullName: true,
        businessName: true,
        businessAddress: true,
        taxId: true,
        reviewReason: true,
        submittedAt: true,
        reviewedAt: true,
      },
    });
    const currentShop = await transaction.merchantShop.findUnique({
      where: { merchantId: actor.id },
      select: merchantShopProfileSelect,
    });
    const businessDetailsChanged = Boolean(
      currentShop &&
        currentVerification &&
        ((input.name !== undefined && currentShop.name !== input.name) ||
          (input.businessAddress !== undefined &&
            currentShop.businessAddress !== input.businessAddress)),
    );
    const businessAddressChanged = Boolean(
      currentVerification &&
        input.businessAddress !== undefined &&
        currentVerification.businessAddress !== input.businessAddress,
    );
    const existingReverificationRequired =
      currentVerification?.status === MerchantKycStatus.pending &&
      currentVerification.reviewReason === merchantShopReverificationReason;
    const reverificationRequested =
      businessDetailsChanged ||
      (existingReverificationRequired && Boolean(reverification));
    if (businessDetailsChanged && !reverification) {
      throw new MerchantShopReverificationDocumentsRequiredError();
    }
    if (
      !businessDetailsChanged &&
      reverification &&
      !existingReverificationRequired
    ) {
      throw new MerchantShopReverificationNotRequiredError();
    }
    const mediaData = {
      ...(media.logo === undefined
        ? {}
        : {
            logoData: media.logo?.bytes ?? null,
            logoMimeType: media.logo?.mimeType ?? null,
          }),
      ...(media.banner === undefined
        ? {}
        : {
            bannerData: media.banner?.bytes ?? null,
            bannerMimeType: media.banner?.mimeType ?? null,
          }),
    };

    const shop = await transaction.merchantShop.upsert({
      where: { merchantId: actor.id },
      create: {
        merchantId: actor.id,
        name:
          input.name ??
          currentShop?.name ??
          currentVerification?.businessName ??
          actor.name,
        slug: makeShopSlug(
          input.name ??
            currentShop?.name ??
            currentVerification?.businessName ??
            actor.name,
          actor.id,
        ),
        businessCategory: input.businessCategory ?? "Other",
        description: input.description ?? null,
        phone: input.phone ?? null,
        email: input.email ?? actor.email,
        businessAddress:
          input.businessAddress ??
          currentShop?.businessAddress ??
          currentVerification?.businessAddress ??
          "",
        country: input.country ?? "Rwanda",
        province: input.province ?? null,
        district: input.district ?? null,
        sector: input.sector ?? null,
        cell: input.cell ?? null,
        village: input.village ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        businessHours: input.businessHours ?? defaultMerchantBusinessHours,
        ...mediaData,
      },
      update: {
        ...input,
        ...mediaData,
      },
      select: merchantShopProfileSelect,
    });
    const profileChangedFields = (
      Object.keys(input) as (keyof MerchantShopProfileUpdateInput)[]
    ).filter(
      (key) =>
        JSON.stringify(currentShop?.[key]) !== JSON.stringify(input[key]),
    );
    const changedFields: string[] = [...profileChangedFields];
    if (media.logo !== undefined) changedFields.push("logo");
    if (media.banner !== undefined) changedFields.push("banner");

    let updatedVerification = currentVerification;
    if (
      currentVerification &&
      (businessDetailsChanged || Boolean(reverificationRequested && reverification))
    ) {
      updatedVerification = await transaction.merchantKyc.update({
        where: { id: currentVerification.id },
        data: {
          ...(businessDetailsChanged
            ? {
                ...(input.name === undefined
                  ? {}
                  : { businessName: input.name }),
                ...(input.businessAddress === undefined
                  ? {}
                  : { businessAddress: input.businessAddress }),
                ...(businessAddressChanged
                  ? {
                      geocodedAddress: null,
                      geocodedLatitude: null,
                      geocodedLongitude: null,
                      geocodedAt: null,
                    }
                  : {}),
              }
            : {}),
          ...(reverificationRequested && reverification
            ? {
                status: MerchantKycStatus.pending,
                ownerFullName: reverification.ownerFullName,
                taxId: reverification.taxId,
                registrationDocument: reverification.registrationDocument.bytes,
                registrationDocumentName:
                  reverification.registrationDocument.fileName,
                registrationDocumentMimeType:
                  reverification.registrationDocument.mimeType,
                identityDocument: reverification.identityDocument.bytes,
                identityDocumentName: reverification.identityDocument.fileName,
                identityDocumentMimeType:
                  reverification.identityDocument.mimeType,
                reviewReason: null,
                reviewedBy: { disconnect: true },
                reviewedAt: null,
                submittedAt: new Date(),
              }
            : {}),
        },
        select: {
          id: true,
          status: true,
          ownerFullName: true,
          businessName: true,
          businessAddress: true,
          taxId: true,
          reviewReason: true,
          submittedAt: true,
          reviewedAt: true,
        },
      });
    }

    if (reverificationRequested && currentVerification) {
      await transaction.merchantKycAudit.create({
        data: {
          id: randomUUID(),
          applicationId: currentVerification.id,
          actorId: actor.id,
          action: MerchantKycAuditAction.reverification_requested,
          reason: merchantShopReverificationReason,
        },
      });
    }

    if (changedFields.length || reverificationRequested) {
      await recordMerchantActivityAudit(transaction, {
        merchantId: actor.id,
        actorId: actor.actorId ?? actor.id,
        entityType: "shop",
        entityId: shop.id,
        entityLabel: shop.name,
        action: reverificationRequested
          ? "reverification_submitted"
          : currentShop
            ? "profile_updated"
            : "profile_created",
        details: {
          changedFields: [
            ...new Set([
              ...changedFields,
              ...(reverificationRequested ? ["verificationDocuments"] : []),
            ]),
          ],
          changes: createAuditChanges(
            currentShop ?? {},
            input,
            profileChangedFields,
          ),
        },
      });
    }

    return { shop, updatedVerification, reverificationRequested };
  });
  return toProfileView(
    verification.shop,
    verification.updatedVerification ?? null,
    verification.reverificationRequested,
  );
}

export async function getMerchantShopMediaBySlug(
  slug: string,
  kind: "logo" | "banner",
) {
  const where = {
    slug,
    merchant: {
      role: UserRole.seller,
      isActive: true,
      isSuspended: false,
      isAnonymized: false,
    },
  };
  if (kind === "logo") {
    const shop = await prisma.merchantShop.findFirst({
      where,
      select: { logoData: true, logoMimeType: true },
    });
    return shop?.logoData && shop.logoMimeType
      ? { bytes: shop.logoData, mimeType: shop.logoMimeType }
      : null;
  }

  const shop = await prisma.merchantShop.findFirst({
    where,
    select: { bannerData: true, bannerMimeType: true },
  });
  return shop?.bannerData && shop.bannerMimeType
    ? { bytes: shop.bannerData, mimeType: shop.bannerMimeType }
    : null;
}

export async function getPublicMerchantShopBySlug(slug: string) {
  const now = new Date();
  const shop = await prisma.merchantShop.findFirst({
    where: {
      slug,
      merchant: {
        role: UserRole.seller,
        isActive: true,
        isSuspended: false,
        isAnonymized: false,
      },
    },
    select: {
      id: true,
      merchantId: true,
      name: true,
      slug: true,
      businessCategory: true,
      description: true,
      phone: true,
      email: true,
      businessAddress: true,
      country: true,
      province: true,
      district: true,
      sector: true,
      cell: true,
      village: true,
      latitude: true,
      longitude: true,
      businessHours: true,
      updatedAt: true,
      logoMimeType: true,
      bannerMimeType: true,
      merchant: {
        select: {
          merchantKyc: {
            select: { status: true },
          },
          products: {
            where: {
              isPublished: true,
              moderationStatus: ProductModerationStatus.published,
            },
            orderBy: { createdAt: "desc" },
            take: 24,
            select: {
              id: true,
              name: true,
              nameRw: true,
              nameFr: true,
              image: true,
              price: true,
              previousPrice: true,
              minimumPrice: true,
              maximumPrice: true,
              category: true,
              categoryInfo: { select: { name: true } },
              stockQuantity: true,
            },
          },
          merchantCampaigns: {
            where: {
              status: "active",
              startsAt: { lte: now },
              endsAt: { gte: now },
            },
            select: {
              id: true,
              name: true,
              description: true,
              kind: true,
            },
            orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
            take: 8,
          },
          merchantBanners: {
            where: {
              placement: "homepage",
              status: "active",
              startsAt: { lte: now },
              endsAt: { gte: now },
            },
            select: {
              id: true,
              title: true,
              subtitle: true,
              imageUrl: true,
              hrefUrl: true,
              position: true,
            },
            orderBy: [{ position: "asc" }, { createdAt: "desc" }],
            take: 5,
          },
        },
      },
    },
  });
  if (!shop) return null;

  return {
    id: shop.id,
    merchantId: shop.merchantId,
    name: shop.name,
    slug: shop.slug,
    businessCategory: shop.businessCategory,
    description: shop.description,
    phone: shop.phone,
    email: shop.email,
    businessAddress: shop.businessAddress,
    country: shop.country,
    province: shop.province,
    district: shop.district,
    sector: shop.sector,
    cell: shop.cell,
    village: shop.village,
    latitude: shop.latitude,
    longitude: shop.longitude,
    updatedAt: shop.updatedAt,
    businessHours: merchantBusinessHoursSchema.parse(shop.businessHours),
    hasLogo: Boolean(shop.logoMimeType),
    hasBanner: Boolean(shop.bannerMimeType),
    verificationStatus: getVerificationStatus(
      shop.merchant.merchantKyc?.status,
    ),
    products: shop.merchant.products,
    campaigns: shop.merchant.merchantCampaigns,
    banners: shop.merchant.merchantBanners,
  };
}

export async function getActiveStorefrontBanners(
  placement: MarketingBannerPlacement,
) {
  const now = new Date();
  return prisma.homepageBanner.findMany({
    where: {
      placement,
      status: "active",
      startsAt: { lte: now },
      endsAt: { gte: now },
      OR: [
        { merchantId: null },
        {
          merchant: {
            role: UserRole.seller,
            isActive: true,
            isSuspended: false,
            isAnonymized: false,
          },
        },
      ],
    },
    select: {
      id: true,
      title: true,
      subtitle: true,
      imageUrl: true,
      hrefUrl: true,
      position: true,
    },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    take: 8,
  });
}
