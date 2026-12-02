import assert from "node:assert/strict";
import test from "node:test";
import {
  expandMerchantPermissions,
  getMerchantStaffRolePermissions,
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

test("legacy shop owners retain full shop permissions", () => {
  const owner = legacyMerchantPermissions(
    {
      canManageProducts: false,
      canManageOrders: false,
      canManageStaff: false,
      canManageFinancialProfile: false,
    },
    "owner",
  );

  assert.ok(owner.includes("shop.manage"));
  assert.ok(owner.includes("staff.manage"));
  assert.ok(owner.includes("finance.manage"));
});

test("permission values are restricted to the registered allowlist", () => {
  assert.equal(isMerchantPermission("staff.manage"), true);
  assert.equal(isMerchantPermission("staff.manage.all"), false);
});

test("documented staff role presets stay least-privilege and use their named permissions", () => {
  const shopManager = getMerchantStaffRolePermissions("shop_manager");
  assert.ok(shopManager?.includes("dashboard.view"));
  assert.ok(shopManager?.includes("shop.manage"));
  assert.ok(shopManager?.includes("products.manage"));
  assert.ok(shopManager?.includes("inventory.manage"));
  assert.ok(shopManager?.includes("orders.manage"));
  assert.ok(shopManager?.includes("customers.view"));
  assert.ok(shopManager?.includes("staff.manage"));
  assert.ok(!shopManager?.includes("finance.view"));
  assert.ok(!shopManager?.includes("messages.manage"));
  assert.ok(!shopManager?.includes("audit.view"));

  const productManager = getMerchantStaffRolePermissions("product_manager");
  assert.ok(productManager?.includes("products.manage"));
  assert.ok(productManager?.includes("inventory.manage"));
  assert.ok(!productManager?.includes("finance.manage"));

  const accountant = getMerchantStaffRolePermissions("accountant");
  assert.ok(accountant?.includes("finance.view"));
  assert.ok(!accountant?.includes("finance.manage"));

  const support = getMerchantStaffRolePermissions("customer_support");
  assert.ok(support?.includes("messages.manage"));
  assert.ok(support?.includes("support.manage"));
  assert.ok(!support?.includes("orders.manage"));
});
