import assert from "node:assert/strict";
import test from "node:test";
import { campaignActivityEventSchema } from "./marketing";

test("campaign activity accepts only view and click events", () => {
  assert.equal(campaignActivityEventSchema.safeParse({ type: "view" }).success, true);
  assert.equal(campaignActivityEventSchema.safeParse({ type: "click" }).success, true);
  assert.equal(
    campaignActivityEventSchema.safeParse({
      type: "conversion",
      orderId: "forged-order",
      amount: 99_999_999,
    }).success,
    false,
  );
  assert.equal(
    campaignActivityEventSchema.safeParse({
      type: "click",
      orderId: "forged-order",
    }).success,
    false,
  );
});
