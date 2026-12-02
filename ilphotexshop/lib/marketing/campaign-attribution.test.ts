import assert from "node:assert/strict";
import test from "node:test";
import {
  createCampaignAttributionToken,
  verifyCampaignAttributionToken,
} from "./campaign-attribution";

test("campaign attribution tokens validate until their seven-day expiry", () => {
  const secret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "test-campaign-attribution-secret";
  try {
    const now = 1_800_000_000_000;
    const token = createCampaignAttributionToken("campaign-123", now);
    assert.equal(verifyCampaignAttributionToken(token, now), "campaign-123");
    assert.equal(verifyCampaignAttributionToken(token, now + 7 * 24 * 60 * 60 * 1000), null);
  } finally {
    if (secret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = secret;
  }
});

test("campaign attribution tokens reject tampering and malformed values", () => {
  const secret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "test-campaign-attribution-secret";
  try {
    const token = createCampaignAttributionToken("campaign-123", 1_800_000_000_000);
    const [campaignId, expiry, signature] = token.split(".");
    assert.equal(
      verifyCampaignAttributionToken(`${campaignId}-changed.${expiry}.${signature}`, 1_800_000_000_000),
      null,
    );
    assert.equal(verifyCampaignAttributionToken("not-a-token"), null);
  } finally {
    if (secret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = secret;
  }
});
