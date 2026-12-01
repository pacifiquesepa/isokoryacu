import assert from "node:assert/strict";
import test from "node:test";
import { defaultMerchantBusinessHours } from "@/lib/merchant-shop";
import { merchantShopProfileUpdateSchema } from "./merchant-shop";

test("accepts business-hours-only shop updates", () => {
  const result = merchantShopProfileUpdateSchema.safeParse({
    businessHours: defaultMerchantBusinessHours,
  });

  assert.equal(result.success, true);
});

test("accepts a single shop profile field update", () => {
  const result = merchantShopProfileUpdateSchema.safeParse({
    description: "Local handmade goods",
  });

  assert.equal(result.success, true);
});

test("requires shop location coordinates to be updated as a pair", () => {
  assert.equal(
    merchantShopProfileUpdateSchema.safeParse({ latitude: -1.95 }).success,
    false,
  );
  assert.equal(
    merchantShopProfileUpdateSchema.safeParse({
      latitude: null,
      longitude: 30.06,
    }).success,
    false,
  );
  assert.equal(
    merchantShopProfileUpdateSchema.safeParse({
      latitude: -1.95,
      longitude: 30.06,
    }).success,
    true,
  );
});
