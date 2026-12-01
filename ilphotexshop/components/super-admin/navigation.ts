import {
  Activity,
  BarChart3,
  CreditCard,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  MessageSquareWarning,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  UserCircle,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavigationItem = {
  label: string;
  href?: string;
};

type NavigationSection = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  items: NavigationItem[];
};

function slugify(label: string) {
  return label
    .toLowerCase()
    .replace(/&/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function createSection(
  id: string,
  label: string,
  basePath: string,
  icon: LucideIcon,
  entries: (string | NavigationItem)[],
): NavigationSection {
  return {
    id,
    label,
    href: basePath,
    icon,
    items: entries.map((entry, index) => {
      if (typeof entry !== "string") return entry;
      return {
        label: entry,
        href: index === 0 ? basePath : `${basePath}/${slugify(entry)}`,
      };
    }),
  };
}

export const superAdminSections: NavigationSection[] = [
  createSection("dashboard", "Dashboard", "/super-admin/dashboard", LayoutDashboard, [
    "Overview",
  ]),
  createSection("users", "User Management", "/super-admin/users", Users, [
    "All Users",
    "Super Administrators",
    "Administrators",
    "Merchants",
    "Customers",
    "Roles & Permissions",
    {
      label: "Staff Members",
      href: "/super-admin/users/staff-members",
    },
    {
      label: "Pending Invitations",
      href: "/super-admin/users/pending-invitations",
    },
    {
      label: "Suspended Users",
      href: "/super-admin/users/suspended-users",
    },
    {
      label: "Inactive Users",
      href: "/super-admin/users/inactive-users",
    },
    {
      label: "Deleted / Archived Users",
      href: "/super-admin/users/archived-users",
    },
  ]),
  createSection("merchants", "Merchant Management", "/super-admin/merchants", Store, [
    { label: "All Merchants", href: "/super-admin/merchants" },
    {
      label: "Pending Applications",
      href: "/super-admin/merchants/pending-applications",
    },
    {
      label: "Approved Merchants",
      href: "/super-admin/merchants/approved-merchants",
    },
    {
      label: "Rejected Applications",
      href: "/super-admin/merchants/rejected-applications",
    },
    {
      label: "Merchant Verification (KYC)",
      href: "/super-admin/merchants/merchant-verification-kyc",
    },
    {
      label: "Suspended Merchants",
      href: "/super-admin/merchants/suspended-merchants",
    },
    {
      label: "Business Information",
      href: "/super-admin/merchants/business-information",
    },
    {
      label: "Merchant Locations",
      href: "/super-admin/merchants/merchant-locations",
    },
    { label: "Merchant Staff", href: "/super-admin/merchants/merchant-staff" },
    { label: "Merchant Financial Profiles", href: "/super-admin/merchants/merchant-financial-profiles" },
    { label: "Payout Account Change Requests", href: "/super-admin/merchants/financial-change-requests" },
    {
      label: "Merchant Performance",
      href: "/super-admin/merchants/merchant-performance",
    },
  ]),
  createSection("products", "Product Management", "/super-admin/products", Package, [
    "All Products",
    { label: "Pending Approval", href: "/super-admin/products/pending-approval" },
    { label: "Published Products", href: "/super-admin/products/published-products" },
    { label: "Scheduled Products", href: "/super-admin/products/scheduled-products" },
    { label: "Draft Products", href: "/super-admin/products/draft-products" },
    { label: "Rejected Products", href: "/super-admin/products/rejected-products" },
    { label: "Hidden Products", href: "/super-admin/products/hidden-products" },
    { label: "Out of Stock", href: "/super-admin/products/out-of-stock" },
    { label: "Categories", href: "/super-admin/products/categories" },
    { label: "Subcategories", href: "/super-admin/products/subcategories" },
    {
      label: "Featured Products",
      href: "/super-admin/products/featured-products",
    },
    { label: "Reported Products", href: "/super-admin/products/reported-products" },
    {
      label: "Product Performance",
      href: "/super-admin/products/product-performance",
    },
  ]),
  createSection("orders", "Order Management", "/super-admin/orders", ShoppingBag, [
    { label: "All Orders", href: "/super-admin/orders" },
    { label: "New Orders", href: "/super-admin/orders/new-orders" },
    {
      label: "Pending Payments",
      href: "/super-admin/orders/pending-payments",
    },
    { label: "Confirmed Orders", href: "/super-admin/orders/confirmed-orders" },
    { label: "Processing Orders", href: "/super-admin/orders/processing-orders" },
    { label: "Shipped Orders", href: "/super-admin/orders/shipped-orders" },
    { label: "Delivered Orders", href: "/super-admin/orders/delivered-orders" },
    { label: "Completed Orders", href: "/super-admin/orders/completed-orders" },
    { label: "Cancelled Orders", href: "/super-admin/orders/cancelled-orders" },
    {
      label: "Returns & Refund Requests",
      href: "/super-admin/orders/returns-refund-requests",
    },
    { label: "Disputes", href: "/super-admin/orders/disputes" },
  ]),
  createSection("analytics", "Analytics & Reports", "/super-admin/analytics", BarChart3, [
    "Sales Analytics",
    "Revenue Analytics",
    { label: "Geographic Analytics", href: "/super-admin/analytics/geographic-analytics" },
    { label: "Website Traffic", href: "/super-admin/analytics/website-traffic" },
    "Merchant Analytics",
    "Customer Analytics",
    "Product Analytics",
    "Best Selling Products",
    "Category Performance",
    {
      label: "Most Viewed Products",
      href: "/super-admin/analytics/most-viewed-products",
    },
    {
      label: "Generated Reports",
      href: "/super-admin/analytics/generated-reports",
    },
  ]),
  createSection("payments", "Payment Management", "/super-admin/payments", CreditCard, [
    {
      label: "Payment Overview",
      href: "/super-admin/payments",
    },
    {
      label: "Merchant Payout Requests",
      href: "/super-admin/payments/merchant-payouts",
    },
    { label: "All Transactions", href: "/super-admin/payments/payment-reports" },
    {
      label: "Pending Verification",
      href: "/super-admin/payments/payment-proofs?status=pending",
    },
    {
      label: "Payment Proofs",
      href: "/super-admin/payments/payment-proofs",
    },
    {
      label: "Approved Payments",
      href: "/super-admin/payments/payment-proofs?status=approved",
    },
    {
      label: "Rejected Payments",
      href: "/super-admin/payments/payment-proofs?status=rejected",
    },
    {
      label: "Bank Accounts",
      href: "/super-admin/payments/bank-accounts?type=bank",
    },
    {
      label: "Mobile Money Accounts",
      href: "/super-admin/payments/bank-accounts?type=mobile_money",
    },
    {
      label: "Payment Methods",
      href: "/super-admin/payments/payment-methods",
    },
    {
      label: "Tax Configuration",
      href: "/super-admin/settings/tax",
    },
    {
      label: "Payment Reversals",
      href: "/super-admin/orders/returns-refund-requests",
    },
    {
      label: "Payment Reports",
      href: "/super-admin/payments/payment-reports",
    },
  ]),
  createSection("finance", "Finance & Settlements", "/super-admin/finance", Wallet, [
    {
      label: "Financial Overview",
      href: "/super-admin/finance",
    },
    {
      label: "Gross Sales",
      href: "/super-admin/finance/gross-sales",
    },
    {
      label: "Platform Commissions",
      href: "/super-admin/finance/platform-commissions",
    },
    {
      label: "Merchant Earnings",
      href: "/super-admin/finance/merchant-earnings",
    },
    {
      label: "Pending Settlements",
      href: "/super-admin/finance/pending-settlements",
    },
    { label: "Merchant Payouts", href: "/super-admin/payments/merchant-payouts" },
    {
      label: "Refunds",
      href: "/super-admin/orders/returns-refund-requests",
    },
    {
      label: "Tax Reports",
      href: "/super-admin/finance/tax-reports",
    },
    {
      label: "Financial Statements",
      href: "/super-admin/finance/gross-sales",
    },
  ]),
  createSection(
    "communication",
    "Communication Center",
    "/super-admin/communication",
    MessageSquare,
    [
      { label: "All Conversations", href: "/super-admin/communication/conversations" },
      { label: "Customer Messages", href: "/super-admin/communication/customer-messages" },
      { label: "Merchant Messages", href: "/super-admin/communication/merchant-messages" },
      { label: "Staff Conversations", href: "/super-admin/communication/staff-conversations" },
      { label: "Support Tickets", href: "/super-admin/communication/support-tickets" },
      { label: "Live Chat", href: "/super-admin/communication/live-chat" },
      {
        label: "Announcements",
        href: "/super-admin/communication/announcements",
      },
      {
        label: "Notifications",
        href: "/super-admin/communication/notifications",
      },
      { label: "Email Campaigns", href: "/super-admin/communication/email-campaigns" },
      { label: "SMS Campaigns", href: "/super-admin/communication/sms-campaigns" },
      { label: "Help Center", href: "/super-admin/communication/help-center" },
    ],
  ),
  createSection(
    "marketing",
    "Marketing & Promotions",
    "/super-admin/marketing",
    Megaphone,
    [
      { label: "Coupons & Discount Codes", href: "/super-admin/marketing/coupons-discount-codes" },
      { label: "Discount Campaigns", href: "/super-admin/marketing/discount-campaigns" },
      { label: "Featured Products", href: "/super-admin/products/featured-products" },
      { label: "Featured Merchants", href: "/super-admin/marketing/featured-merchants" },
      { label: "Homepage Banners", href: "/super-admin/marketing/homepage-banners" },
      { label: "Campaign Scheduling", href: "/super-admin/marketing/campaign-scheduling" },
      { label: "Special Offers", href: "/super-admin/marketing/special-offers" },
      { label: "Campaign Performance", href: "/super-admin/marketing/campaign-performance" },
    ],
  ),
  createSection("delivery", "Delivery & Logistics", "/super-admin/delivery", Truck, [
    { label: "All Shipments", href: "/super-admin/orders/shipped-orders" },
    { label: "Pending Deliveries", href: "/super-admin/orders/confirmed-orders" },
    { label: "Delivery Tracking", href: "/super-admin/orders/shipped-orders" },
    {
      label: "Delivery Fees",
      href: "/super-admin/delivery/delivery-fees",
    },
    { label: "Completed Deliveries", href: "/super-admin/orders/delivered-orders" },
    { label: "Delivery Issues", href: "/super-admin/orders/disputes" },
  ]),
  createSection(
    "reviews-disputes",
    "Reviews & Disputes",
    "/super-admin/reviews-disputes",
    MessageSquareWarning,
    [
      { label: "All Reviews", href: "/super-admin/reviews-disputes/all-reviews" },
      { label: "Reported Reviews", href: "/super-admin/products/reported-products" },
      { label: "Customer Complaints", href: "/super-admin/communication/support-tickets" },
      { label: "Open Disputes", href: "/super-admin/orders/disputes?status=open" },
      { label: "Resolved Disputes", href: "/super-admin/orders/disputes?status=resolved" },
      { label: "Closed Disputes", href: "/super-admin/orders/disputes?status=closed" },
    ],
  ),
  createSection(
    "security",
    "Security & Audit",
    "/super-admin/security",
    ShieldCheck,
    [
      { label: "Role Change Audit", href: "/super-admin/security" },
      {
        label: "Merchant Access Audit",
        href: "/super-admin/security/merchant-access",
      },
      {
        label: "KYC Decision Audit",
        href: "/super-admin/security/merchant-kyc",
      },
      { label: "All Audit Logs", href: "/super-admin/security/audit-logs" },
      { label: "Login History", href: "/super-admin/security/login-history" },
      { label: "Active Sessions", href: "/super-admin/security/active-sessions" },
      { label: "IP Address Monitoring", href: "/super-admin/security/ip-address-monitoring" },
      { label: "Failed Login Attempts", href: "/super-admin/security/failed-login-attempts" },
      { label: "Security Alerts", href: "/super-admin/security/security-alerts" },
      { label: "Two-Factor Authentication", href: "/super-admin/security/two-factor-authentication" },
      { label: "Password & Access Policies", href: "/super-admin/security/password-access-policies" },
      { label: "Device Management", href: "/super-admin/security/device-management" },
      { label: "Security Reports", href: "/super-admin/security/security-reports" },
    ],
  ),
  createSection("settings", "System Settings", "/super-admin/settings", Settings, [
    { label: "General Settings", href: "/super-admin/settings/general" },
    {
      label: "Appearance & Theme Settings",
      href: "/super-admin/settings/appearance",
    },
    {
      label: "Support Contact Settings",
      href: "/super-admin/settings/support",
    },
    {
      label: "Branding & Logo",
      href: "/super-admin/settings/branding",
    },
    {
      label: "Typography Settings",
      href: "/super-admin/settings/typography",
    },
    {
      label: "Language & Localization",
      href: "/super-admin/settings/localization",
    },
    {
      label: "Marketplace Settings",
      href: "/super-admin/settings/marketplace",
    },
    {
      label: "Payment Configuration",
      href: "/super-admin/settings/payment",
    },
    {
      label: "Email Configuration",
      href: "/super-admin/settings/email",
    },
    {
      label: "SMS Configuration",
      href: "/super-admin/settings/sms",
    },
    {
      label: "Storage & Cache Settings",
      href: "/super-admin/settings/storage",
    },
    {
      label: "Currency Settings",
      href: "/super-admin/settings/currency",
    },
    {
      label: "Security Configuration",
      href: "/super-admin/settings/security",
    },
    {
      label: "Maintenance Mode",
      href: "/super-admin/settings/maintenance",
    },
  ]),
  createSection(
    "monitoring",
    "System Monitoring",
    "/super-admin/monitoring",
    Activity,
    [
      {
        label: "System Health",
        href: "/super-admin/monitoring/system-health",
      },
      {
        label: "Database Monitoring",
        href: "/super-admin/monitoring/database-monitoring",
      },
      {
        label: "Redis Monitoring",
        href: "/super-admin/monitoring/redis-monitoring",
      },
      {
        label: "Server Performance",
        href: "/super-admin/monitoring/server-performance",
      },
      {
        label: "Storage Usage",
        href: "/super-admin/monitoring/storage-usage",
      },
      { label: "Background Jobs", href: "/super-admin/monitoring/background-jobs" },
      { label: "Application Errors", href: "/super-admin/monitoring/application-errors" },
      { label: "Database Backups", href: "/super-admin/monitoring/database-backups" },
      { label: "Backup History", href: "/super-admin/monitoring/backup-history" },
      { label: "Maintenance Tools", href: "/super-admin/monitoring/maintenance-tools" },
    ],
  ),
  createSection("account", "Profile & Account", "/super-admin/account", UserCircle, [
    "My Profile",
    { label: "Change Password", href: "/super-admin/account/change-password" },
    { label: "My Security", href: "/super-admin/security/two-factor-authentication" },
    { label: "My Devices & Sessions", href: "/super-admin/account/devices" },
    { label: "Notification Preferences", href: "/super-admin/account/notifications" },
    { label: "Help & Support", href: "/super-admin/communication/help-center" },
  ]),
];

export function getSuperAdminNavigationMatch(href: string) {
  for (const section of superAdminSections) {
    const item = section.items.find((candidate) => candidate.href === href);
    if (item) return { section, item };
  }
  return null;
}

export const superAdminSearchItems = superAdminSections.flatMap((section) =>
  section.items
    .filter(
      (item): item is NavigationItem & { href: string } =>
        typeof item.href === "string",
    )
    .map((item) => ({
      ...item,
      sectionLabel: section.label,
    })),
);
