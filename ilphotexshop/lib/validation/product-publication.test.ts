import assert from "node:assert/strict";
import test from "node:test";
import { productPublicationSchema } from "./products";

test("requires a valid timezone for scheduled publication", () => {
  const scheduledAt = "2030-01-15T10:30:00.000Z";
  assert.equal(
    productPublicationSchema.safeParse({
      mode: "schedule",
      scheduledAt,
      scheduledTimezone: "Africa/Kigali",
    }).success,
    true,
  );
  assert.equal(
    productPublicationSchema.safeParse({
      mode: "schedule",
      scheduledAt,
    }).success,
    false,
  );
  assert.equal(
    productPublicationSchema.safeParse({
      mode: "schedule",
      scheduledAt,
      scheduledTimezone: "Not/A_Timezone",
    }).success,
    false,
  );
});

test("rejects scheduling metadata for non-scheduled publication modes", () => {
  assert.equal(
    productPublicationSchema.safeParse({
      mode: "review",
      scheduledAt: null,
      scheduledTimezone: "Africa/Kigali",
    }).success,
    false,
  );
});
