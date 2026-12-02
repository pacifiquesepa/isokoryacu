import assert from "node:assert/strict";
import test from "node:test";
import { getCampaignConversionValue } from "./campaign-conversion-value";

test("campaign conversion value only includes items from the campaign merchant", () => {
  assert.equal(
    getCampaignConversionValue(
      [
        { sellerId: "merchant-a", amount: 25_000 },
        { sellerId: "merchant-b", amount: 70_000 },
        { sellerId: "merchant-a", amount: 15_000 },
        { sellerId: null, amount: 10_000 },
      ],
      "merchant-a",
    ),
    40_000,
  );
});
