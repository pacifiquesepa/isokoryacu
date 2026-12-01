import {
  ArrowUpRight,
  ChartNoAxesCombined,
  Megaphone,
  MessageCircle,
  ReceiptText,
  Settings,
  LifeBuoy,
  Boxes,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Store,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { MerchantPermission } from "@/lib/merchant-permissions";

export type MerchantNavSection = {
  id: string;
  label: string;
  icon: LucideIcon;
  permission: MerchantPermission[];
  items: { label: string; href: string; permission?: MerchantPermission[] }[];
};

export const merchantNavSections: MerchantNavSection[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    permission: ["dashboard.view"],
    items: [{ label: "Dashboard", href: "/merchant/dashboard" }],
  },
  {
    id: "shop",
    label: "My Shop",
    icon: Store,
    permission: ["shop.manage"],
    items: [
      { label: "Shop profile", href: "/merchant/shop" },
      { label: "Branding", href: "/merchant/shop/branding" },
      { label: "Location", href: "/merchant/shop/location" },
      { label: "Business hours", href: "/merchant/shop/hours" },
    ],
  },
  {
    id: "products",
    label: "My products",
    icon: Package,
    permission: ["products.view", "products.manage", "analytics.view"],
    items: [
      { label: "All products", href: "/merchant/products", permission: ["products.view", "products.manage"] },
      { label: "Add product", href: "/merchant/products/new", permission: ["products.manage"] },
      { label: "Published", href: "/merchant/products?status=published", permission: ["products.view", "products.manage"] },
      { label: "Unpublished", href: "/merchant/products?status=unpublished", permission: ["products.view", "products.manage"] },
      { label: "Out of stock", href: "/merchant/products?status=out-of-stock", permission: ["products.view", "products.manage"] },
      { label: "Draft", href: "/merchant/products?status=draft", permission: ["products.view", "products.manage"] },
      { label: "Pending approval", href: "/merchant/products?status=pending", permission: ["products.view", "products.manage"] },
      { label: "Scheduled", href: "/merchant/products?status=scheduled", permission: ["products.view", "products.manage"] },
      { label: "Rejected", href: "/merchant/products?status=rejected", permission: ["products.view", "products.manage"] },
      { label: "Hidden", href: "/merchant/products?status=hidden", permission: ["products.view", "products.manage"] },
      { label: "Featured", href: "/merchant/products?status=featured", permission: ["products.view", "products.manage"] },
      { label: "Archived", href: "/merchant/products?status=archived", permission: ["products.view", "products.manage"] },
      { label: "Performance", href: "/merchant/products/performance", permission: ["analytics.view"] },
    ],
  },
  {
    id: "orders",
    label: "My orders",
    icon: ShoppingBag,
    permission: ["orders.view", "orders.manage"],
    items: [
      { label: "All orders", href: "/merchant/orders" },
      { label: "New orders", href: "/merchant/orders?status=pending" },
      { label: "Pending confirmation", href: "/merchant/orders?status=pending" },
      { label: "Payment verified", href: "/merchant/orders?status=confirmed" },
      { label: "Processing", href: "/merchant/orders?status=processing" },
      { label: "Shipped", href: "/merchant/orders?status=shipped" },
      { label: "Completed", href: "/merchant/orders?status=fulfilled" },
      { label: "Cancelled", href: "/merchant/orders?status=cancelled" },
      { label: "Return requests", href: "/merchant/orders/returns" },
      { label: "Disputes", href: "/merchant/orders/disputes" },
    ],
  },
  {
    id: "customers",
    label: "Customers",
    icon: Users,
    permission: ["customers.view"],
    items: [{ label: "My customers", href: "/merchant/customers" }],
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Boxes,
    permission: ["inventory.manage"],
    items: [
      { label: "Stock Overview", href: "/merchant/inventory" },
      { label: "All Inventory", href: "/merchant/inventory/all" },
      { label: "Low Stock", href: "/merchant/inventory/low-stock" },
      { label: "Out of Stock", href: "/merchant/inventory/out-of-stock" },
      { label: "Stock Adjustments", href: "/merchant/inventory/adjustments" },
      { label: "Stock Movement History", href: "/merchant/inventory/movements" },
      { label: "Stock Alerts", href: "/merchant/inventory/alerts" },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    icon: Wallet,
    permission: ["finance.view", "finance.manage"],
    items: [
      { label: "Earnings Overview", href: "/merchant/finance", permission: ["finance.view", "finance.manage"] },
      { label: "Total Earnings", href: "/merchant/finance/total-earnings", permission: ["finance.view", "finance.manage"] },
      { label: "Pending Earnings", href: "/merchant/finance/pending-earnings", permission: ["finance.view", "finance.manage"] },
      { label: "Available Balance", href: "/merchant/finance/available-balance", permission: ["finance.view", "finance.manage"] },
      { label: "Payout Requests", href: "/merchant/finance/payout-requests", permission: ["finance.view", "finance.manage"] },
      { label: "Payout History", href: "/merchant/finance/payout-history", permission: ["finance.view", "finance.manage"] },
      { label: "Transaction History", href: "/merchant/finance/transactions", permission: ["finance.view", "finance.manage"] },
      { label: "Platform Commission", href: "/merchant/finance/commission", permission: ["finance.view", "finance.manage"] },
      { label: "Financial Statements", href: "/merchant/finance/statements", permission: ["finance.view", "finance.manage"] },
      { label: "Payout Account", href: "/merchant/finance/payout-account", permission: ["finance.view", "finance.manage"] },
    ],
  },
  {
    id: "analytics",
    label: "Product Analytics",
    icon: ChartNoAxesCombined,
    permission: ["analytics.view"],
    items: [
      { label: "Sales analytics", href: "/merchant/analytics" },
      { label: "Best sellers", href: "/merchant/analytics#best-sellers" },
    ],
  },
  {
    id: "marketing",
    label: "Marketing & Promotions",
    icon: Megaphone,
    permission: ["marketing.manage"],
    items: [
      { label: "My promotions", href: "/merchant/promotions" },
      { label: "Featured requests", href: "/merchant/promotions#featured" },
    ],
  },
  {
    id: "messages",
    label: "Messages & Support",
    icon: MessageCircle,
    permission: ["messages.view", "messages.manage", "support.manage"],
    items: [
      { label: "Conversations", href: "/merchant/messages", permission: ["messages.view", "messages.manage"] },
      { label: "Support tickets", href: "/merchant/support", permission: ["support.manage"] },
      { label: "Notifications", href: "/merchant/notifications", permission: ["messages.view"] },
    ],
  },
  {
    id: "audit",
    label: "Audit Logs",
    icon: ReceiptText,
    permission: ["audit.view"],
    items: [{ label: "Activity history", href: "/merchant/audit" }],
  },
  {
    id: "settings",
    label: "My Settings",
    icon: Settings,
    permission: ["settings.manage"],
    items: [
      { label: "Account settings", href: "/merchant/settings" },
      { label: "Security", href: "/merchant/settings/security" },
    ],
  },
  {
    id: "help",
    label: "Help & Support",
    icon: LifeBuoy,
    permission: ["support.manage"],
    items: [{ label: "Help center", href: "/merchant/help" }],
  },
  {
    id: "staff",
    label: "Staff Management",
    icon: Users,
    permission: ["staff.manage"],
    items: [
      { label: "All staff", href: "/merchant/staff" },
      { label: "Active staff", href: "/merchant/staff?status=active" },
      { label: "Suspended staff", href: "/merchant/staff?status=inactive" },
      { label: "Invitations", href: "/merchant/staff/invitations" },
    ],
  },
  {
    id: "account",
    label: "My account",
    icon: UserRound,
    permission: ["profile.manage"],
    items: [{ label: "Profile", href: "/merchant/profile" }],
  },
];

export const merchantSearchItems = merchantNavSections.flatMap((section) =>
  section.items.map((item) => ({
    ...item,
    sectionLabel: section.label,
  })),
);

export const merchantStorefrontLink = {
  label: "View storefront",
  icon: ArrowUpRight,
};
