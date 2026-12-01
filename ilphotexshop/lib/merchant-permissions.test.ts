import assert from "node:assert/strict";
import test from "node:test";
import {
  expandMerchantPermissions,
  isMerchantPermission,
  legacyMerchantPermissions,
  legacyPermissionFlags,
} from "./merchant-permissions";

test("manage permissions imply corresponding read access without granting other modules", () => {
  const permissions = expandMerchantPermissions([
    "products.manage",
    "orders.manage",
    "finance.manage",
    "messages.manage",
  ]);

  assert.ok(permissions.includes("products.view"));
  assert.ok(permissions.includes("orders.view"));
  assert.ok(permissions.includes("finance.view"));
  assert.ok(permissions.includes("messages.view"));
  assert.ok(!permissions.includes("marketing.manage"));
});

test("legacy support role and permission flags retain their established access", () => {
  const support = legacyMerchantPermissions(
    {
      canManageProducts: false,
      canManageOrders: false,
      canManageStaff: false,
      canManageFinancialProfile: false,
    },
    "support",
  );
  assert.ok(support.includes("messages.manage"));
  assert.ok(support.includes("support.manage"));
  assert.ok(!support.includes("products.manage"));

  assert.deepEqual(
    legacyPermissionFlags(["products.manage", "finance.manage"]),
    {
      canManageProducts: true,
      canManageOrders: false,
      canManageStaff: false,
      canManageFinancialProfile: true,
    },
  );
});

test("permission values are restricted to the registered allowlist", () => {
  assert.equal(isMerchantPermission("staff.manage"), true);
  assert.equal(isMerchantPermission("staff.manage.all"), false);
});
