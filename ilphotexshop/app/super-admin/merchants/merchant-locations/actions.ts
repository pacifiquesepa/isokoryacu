"use server";

import { MerchantKycAuditAction } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import {
  geocodeRwandanBusinessAddress,
  PhotonGeocodingError,
} from "@/lib/geocoding/photon";
import { prisma } from "@/lib/prisma";
import { checkSuperAdminGeocodingLimit } from "@/lib/rate-limit";

function redirectToLocations(status: string, query: string, page: number): never {
  const search = new URLSearchParams();
  if (query) search.set("q", query);
  search.set("page", String(page));
  search.set("geocode", status);
  redirect(`/super-admin/merchants/merchant-locations?${search.toString()}`);
}

export async function geocodeMerchantLocation(formData: FormData) {
  const actor = await requireSuperAdminPageUser(
    "/super-admin/merchants/merchant-locations",
  );
  const id = formData.get("applicationId");
  const queryValue = formData.get("q");
  const pageValue = formData.get("page");
  const query =
    typeof queryValue === "string" ? queryValue.trim().slice(0, 100) : "";
  const requestedPage =
    typeof pageValue === "string" ? Number.parseInt(pageValue, 10) : 1;
  const page = Number.isSafeInteger(requestedPage)
    ? Math.max(1, Math.min(1000, requestedPage))
    : 1;
  const finish = (status: string) => redirectToLocations(status, query, page);

  if (formData.get("consent") !== "yes") return finish("consent_required");
  if (typeof id !== "string" || id.length < 1 || id.length > 100) {
    return finish("invalid_record");
  }

  const limit = await checkSuperAdminGeocodingLimit(actor.id);
  if (!limit.allowed) {
    return finish(
      limit.reason === "unconfigured"
        ? "rate_limit_unconfigured"
        : limit.reason === "unavailable"
          ? "rate_limit_unavailable"
          : "rate_limited",
    );
  }

  const application = await prisma.merchantKyc.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      businessAddress: true,
      geocodedAddress: true,
      geocodedLatitude: true,
      geocodedLongitude: true,
    },
  });
  if (!application) return finish("record_not_found");

  if (
    application.geocodedAddress === application.businessAddress &&
    application.geocodedLatitude !== null &&
    application.geocodedLongitude !== null
  ) {
    return finish("already_geocoded");
  }

  await prisma.merchantKycAudit.create({
    data: {
      applicationId: application.id,
      actorId: actor.id,
      action: MerchantKycAuditAction.geocoding_requested,
      reason: "Photon lookup requested after explicit Super Admin confirmation",
    },
  });

  let coordinates: Awaited<ReturnType<typeof geocodeRwandanBusinessAddress>>;
  try {
    coordinates = await geocodeRwandanBusinessAddress(
      application.businessAddress,
    );
  } catch (error) {
    const reason =
      error instanceof PhotonGeocodingError ? error.reason : "unexpected";
    console.error("Merchant address geocoding failed", { reason });
    return finish("provider_error");
  }

  if (!coordinates) return finish("not_found");

  const geocodedAt = new Date();
  const updated = await prisma.$transaction(async (transaction) => {
    const currentRecord = await transaction.merchantKyc.updateMany({
      where: {
        id: application.id,
        businessAddress: application.businessAddress,
      },
      data: {
        geocodedAddress: application.businessAddress,
        geocodedLatitude: coordinates.latitude,
        geocodedLongitude: coordinates.longitude,
        geocodedAt,
      },
    });
    if (currentRecord.count !== 1) return false;

    await transaction.merchantKyc.updateMany({
      where: { businessAddress: application.businessAddress },
      data: {
        geocodedAddress: application.businessAddress,
        geocodedLatitude: coordinates.latitude,
        geocodedLongitude: coordinates.longitude,
        geocodedAt,
      },
    });
    return true;
  });

  if (!updated) return finish("address_changed");

  revalidatePath("/super-admin/merchants/merchant-locations");
  revalidatePath("/super-admin/analytics/geographic-analytics");
  revalidatePath(
    `/super-admin/merchants/${encodeURIComponent(application.userId)}`,
  );
  return finish("success");
}
