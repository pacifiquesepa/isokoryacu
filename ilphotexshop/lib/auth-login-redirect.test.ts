import assert from "node:assert/strict";
import test from "node:test";
import { getPostLoginDestination } from "./auth-login-redirect";

test("default post-login destinations follow the authenticated role", () => {
  assert.equal(getPostLoginDestination("customer", "/"), "/");
  assert.equal(getPostLoginDestination("seller", "/"), "/merchant/dashboard");
  assert.equal(getPostLoginDestination("admin", "/"), "/admin/dashboard");
  assert.equal(
    getPostLoginDestination("super_admin", "/"),
    "/super-admin/dashboard",
  );
});

test("non-customers are redirected away from customer-only callback paths", () => {
  assert.equal(
    getPostLoginDestination("seller", "/account/profile"),
    "/merchant/dashboard",
  );
  assert.equal(
    getPostLoginDestination("admin", "/orders/123"),
    "/admin/dashboard",
  );
  assert.equal(
    getPostLoginDestination("super_admin", "/account?tab=profile"),
    "/super-admin/dashboard",
  );
});

test("compatible callbacks and customer account destinations are preserved", () => {
  assert.equal(
    getPostLoginDestination("customer", "/account/profile"),
    "/account/profile",
  );
  assert.equal(
    getPostLoginDestination("seller", "/merchant/orders"),
    "/merchant/orders",
  );
});
