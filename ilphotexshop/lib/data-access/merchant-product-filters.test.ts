import assert from "node:assert/strict";
import test from "node:test";
import { getMerchantProductFilterWhere } from "./merchant-product-filters";

test("keeps archived products separate from active product filters", () => {
  const activeFilterNames = [
    "all",
    "published",
    "unpublished",
    "out-of-stock",
    "draft",
    "pending",
    "scheduled",
    "rejected",
    "hidden",
    "featured",
  ] as const;

  for (const filter of activeFilterNames) {
    assert.deepEqual(
      getMerchantProductFilterWhere("merchant-id", filter).archivedAt,
      null,
    );
  }
  assert.deepEqual(getMerchantProductFilterWhere("merchant-id", "archived"), {
    ownerId: "merchant-id",
    archivedAt: { not: null },
  });
});
