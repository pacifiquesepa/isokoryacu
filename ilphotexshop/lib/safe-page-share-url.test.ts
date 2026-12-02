import assert from "node:assert/strict";
import test from "node:test";
import {
  getSafePagePath,
  getSafePageSearch,
  getSafePageShareUrl,
} from "./safe-page-share-url";

test("keeps safe pagination and filters but strips search terms and tokens", () => {
  assert.equal(
    getSafePageSearch(
      "?page=2&status=approved&q=private%40example.com&token=secret",
    ),
    "page=2&status=approved",
  );
});

test("allows only one bounded safe value per query key", () => {
  assert.equal(
    getSafePageSearch("?page=1&page=2&category=private%20value&sort=name"),
    "page=1&sort=name",
  );
});

test("builds a share URL without query secrets or fragments", () => {
  assert.equal(
    getSafePageShareUrl(
      "https://shop.example/super-admin/users?page=3&q=customer@example.com#record",
    ),
    "https://shop.example/super-admin/users?page=3",
  );
  assert.equal(
    getSafePagePath("/merchant/orders", "page=2&customerId=private-id"),
    "/merchant/orders?page=2",
  );
});
