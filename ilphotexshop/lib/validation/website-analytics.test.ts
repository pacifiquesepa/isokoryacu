import assert from "node:assert/strict";
import test from "node:test";
import { isTrackableWebsitePath } from "./website-analytics";

test("tracks storefront routes without query strings", () => {
  assert.equal(isTrackableWebsitePath("/"), true);
  assert.equal(isTrackableWebsitePath("/shops/photography"), true);
});

test("does not track private routes or sensitive URL data", () => {
  for (const path of [
    "/account/payments",
    "/super-admin/security",
    "/api/analytics/visit",
    "/checkout?token=secret",
    "/staff-invite/private-token",
    "//external.example/path",
    "/shops/%2F..%2Faccount",
  ]) {
    assert.equal(isTrackableWebsitePath(path), false, path);
  }
});
