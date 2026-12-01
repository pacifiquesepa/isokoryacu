export const MERCHANT_PERMISSIONS = [
  "dashboard.view",
  "shop.manage",
  "products.view",
  "products.manage",
  "inventory.manage",
  "orders.view",
  "orders.manage",
  "customers.view",
  "finance.view",
  "finance.manage",
  "analytics.view",
  "marketing.manage",
  "messages.view",
  "messages.manage",
  "staff.manage",
  "audit.view",
  "profile.manage",
  "settings.manage",
  "support.manage",
] as const;

export type MerchantPermission = (typeof MERCHANT_PERMISSIONS)[number];

export const MERCHANT_PERMISSION_LABELS: Record<MerchantPermission, string> = {
  "dashboard.view": "View dashboard",
  "shop.manage": "Manage shop profile",
  "products.view": "View products",
  "products.manage": "Create and manage products",
  "inventory.manage": "Manage inventory",
  "orders.view": "View orders",
  "orders.manage": "Manage orders and returns",
  "customers.view": "View customers",
  "finance.view": "View finances",
  "finance.manage": "Manage financial requests",
  "analytics.view": "View analytics",
  "marketing.manage": "Manage promotions",
  "messages.view": "View conversations",
  "messages.manage": "Reply to conversations",
  "staff.manage": "Manage staff and roles",
  "audit.view": "View audit history",
  "profile.manage": "Manage personal profile",
  "settings.manage": "Manage workspace settings",
  "support.manage": "Manage support requests",
};

export function isMerchantPermission(value: string): value is MerchantPermission {
  return (MERCHANT_PERMISSIONS as readonly string[]).includes(value);
}

export function expandMerchantPermissions(
  permissions: readonly MerchantPermission[],
): MerchantPermission[] {
  const expanded = new Set(permissions);
  if (expanded.has("products.manage")) expanded.add("products.view");
  if (expanded.has("orders.manage")) expanded.add("orders.view");
  if (expanded.has("finance.manage")) expanded.add("finance.view");
  if (expanded.has("messages.manage")) expanded.add("messages.view");
  return [...expanded];
}

export function legacyMerchantPermissions(flags: {
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageStaff: boolean;
  canManageFinancialProfile: boolean;
}, role?: "owner" | "manager" | "operations" | "support" | "finance"): MerchantPermission[] {
  const permissions = new Set<MerchantPermission>([
    "dashboard.view",
    "profile.manage",
    "settings.manage",
  ]);
  if (flags.canManageProducts) {
    permissions.add("products.view");
    permissions.add("products.manage");
    permissions.add("inventory.manage");
    permissions.add("analytics.view");
    permissions.add("marketing.manage");
  }
  if (flags.canManageOrders) {
    permissions.add("orders.view");
    permissions.add("orders.manage");
    permissions.add("customers.view");
    permissions.add("messages.view");
    permissions.add("messages.manage");
    permissions.add("support.manage");
  }
  if (flags.canManageStaff) permissions.add("staff.manage");
  if (flags.canManageFinancialProfile) {
    permissions.add("finance.view");
    permissions.add("finance.manage");
    permissions.add("audit.view");
  }
  if (role === "support") {
    permissions.add("customers.view");
    permissions.add("messages.view");
    permissions.add("messages.manage");
    permissions.add("support.manage");
  }
  return [...permissions];
}

export function legacyPermissionFlags(permissions: readonly MerchantPermission[]) {
  return {
    canManageProducts: permissions.includes("products.manage"),
    canManageOrders: permissions.includes("orders.manage"),
    canManageStaff: permissions.includes("staff.manage"),
    canManageFinancialProfile: permissions.includes("finance.manage"),
  };
}
