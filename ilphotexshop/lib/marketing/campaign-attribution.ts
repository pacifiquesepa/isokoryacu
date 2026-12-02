import { createHmac, timingSafeEqual } from "node:crypto";

export const CAMPAIGN_ATTRIBUTION_COOKIE = "ilphotox_campaign_attribution";
export const CAMPAIGN_ATTRIBUTION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const maxAgeMilliseconds = CAMPAIGN_ATTRIBUTION_MAX_AGE_SECONDS * 1000;

function getAttributionSecret() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Campaign attribution secret is not configured");
  return secret;
}

export function createCampaignAttributionToken(
  campaignId: string,
  now = Date.now(),
) {
  const expiresAt = now + maxAgeMilliseconds;
  const payload = `${campaignId}.${expiresAt}`;
  const signature = createHmac("sha256", getAttributionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyCampaignAttributionToken(
  token: string | undefined,
  now = Date.now(),
) {
  if (!token || token.length > 256) return null;
  const [campaignId, expiresAtText, signature, ...rest] = token.split(".");
  if (
    rest.length ||
    !campaignId ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(campaignId) ||
    !expiresAtText ||
    !/^\d{1,16}$/.test(expiresAtText) ||
    !signature ||
    !/^[A-Za-z0-9_-]+$/.test(signature)
  ) {
    return null;
  }

  const expiresAt = Number(expiresAtText);
  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now ||
    expiresAt - now > maxAgeMilliseconds
  ) {
    return null;
  }

  const expected = createHmac("sha256", getAttributionSecret())
    .update(`${campaignId}.${expiresAtText}`)
    .digest();
  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return null;
  }

  return campaignId;
}
