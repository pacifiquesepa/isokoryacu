import { z } from "zod";

const photonFeatureSchema = z.object({
  geometry: z.object({
    coordinates: z.tuple([z.number().finite(), z.number().finite()]),
  }),
  properties: z.object({
    countrycode: z.string().optional(),
  }).passthrough(),
}).passthrough();

const photonResponseSchema = z.object({
  features: z.array(photonFeatureSchema),
}).passthrough();

export class PhotonGeocodingError extends Error {
  constructor(readonly reason: "unavailable" | "invalid_response") {
    super(`Photon geocoding ${reason}`);
    this.name = "PhotonGeocodingError";
  }
}

export function parsePhotonCoordinates(payload: unknown) {
  const parsed = photonResponseSchema.safeParse(payload);
  if (!parsed.success) throw new PhotonGeocodingError("invalid_response");

  const feature = parsed.data.features.find(
    (candidate) => candidate.properties.countrycode?.toUpperCase() === "RW",
  );
  if (!feature) return null;

  const [longitude, latitude] = feature.geometry.coordinates;
  if (
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new PhotonGeocodingError("invalid_response");
  }

  return { latitude, longitude };
}

export async function geocodeRwandanBusinessAddress(address: string) {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", `${address}, Rwanda`);
  url.searchParams.set("limit", "1");
  url.searchParams.set("lang", "en");
  url.searchParams.set("countrycode", "RW");
  url.searchParams.set("bbox", "28.8,-3.0,31.0,-1.0");

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "ILPhotoXShop/1.0 (Super Admin geocoding)",
      },
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
  } catch {
    throw new PhotonGeocodingError("unavailable");
  }

  if (!response.ok) throw new PhotonGeocodingError("unavailable");

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new PhotonGeocodingError("invalid_response");
  }

  return parsePhotonCoordinates(payload);
}
