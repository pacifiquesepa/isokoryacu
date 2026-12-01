import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { getSuperAdminMerchantDetail } from "@/lib/data-access/super-admin-merchant-management";
import SuperAdminLocationMap from "@/components/super-admin/location-map";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import type { GeocodedMapPoint } from "@/lib/geocoding/types";

export const metadata: Metadata = { title: "Merchant Details | ILPhotoX Shop", robots: { index: false, follow: false } };
const dateFormat = new Intl.DateTimeFormat("en-RW", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function maskDestination(value: string | null | undefined) {
  if (!value) return "";
  const normalized = value.replace(/\s+/g, "");
  return normalized.length <= 4 ? "••••" : `••••${normalized.slice(-4)}`;
}

function kycActionLabel(action: string) {
  if (action === "geocoding_requested") return "Location geocoding requested";
  if (action === "reverification_requested") return "Re-verification requested";
  if (action === "approved") return "Approved";
  if (action === "rejected") return "Declined";
  return "Erased";
}

type MerchantDetailData = NonNullable<
  Awaited<ReturnType<typeof getSuperAdminMerchantDetail>>
>;

function getMerchantRecordFields(data: MerchantDetailData) {
  const { merchant, products, orders, accessAudit, kycAudit } = data;
  const kyc = merchant.merchantKyc;
  const geocodedLocation =
    kyc &&
    kyc.geocodedAddress === kyc.businessAddress &&
    kyc.geocodedLatitude !== null &&
    kyc.geocodedLongitude !== null
      ? {
          id: kyc.id,
          label: kyc.businessName,
          latitude: kyc.geocodedLatitude,
          longitude: kyc.geocodedLongitude,
          geocodedAt: kyc.geocodedAt,
        }
      : null;
  const profile = merchant.merchantFinancialProfile;
  const auditRows = [
    ...accessAudit.map((row) => ({
      label: `${row.action === "suspended" ? "Suspended" : "Reactivated"} by ${row.actor.name}`,
      detail: row.reason ?? "No reason recorded",
      date: row.createdAt,
    })),
    ...kycAudit.map((row) => ({
      label: `KYC ${kycActionLabel(row.action)} by ${row.actor.name}`,
      detail: row.reason ?? "No reason recorded",
      date: row.createdAt,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  return [
    { label: "Merchant ID", value: merchant.id },
    { label: "Full name", value: merchant.name },
    { label: "Email", value: merchant.email },
    { label: "Phone", value: merchant.phone ?? "Not provided" },
    {
      label: "Account state",
      value: merchant.isAnonymized
        ? "Anonymized"
        : merchant.archivedAt
          ? "Archived"
          : merchant.isSuspended
            ? "Suspended"
            : merchant.isActive
              ? "Active"
              : "Inactive",
    },
    { label: "Registered", value: dateFormat.format(merchant.createdAt) },
    {
      label: "Last login",
      value: merchant.lastLoginAt
        ? dateFormat.format(merchant.lastLoginAt)
        : "Not recorded",
    },
    { label: "Business name", value: kyc?.businessName ?? "Not submitted" },
    { label: "Business owner", value: kyc?.ownerFullName ?? "Not submitted" },
    { label: "Business address", value: kyc?.businessAddress ?? "Not submitted" },
    {
      label: "Map verification",
      value: geocodedLocation
        ? `Approximate Photon coordinates saved${geocodedLocation.geocodedAt ? ` on ${dateFormat.format(geocodedLocation.geocodedAt)}` : ""}; verify before relying on them`
        : "Not geocoded; a Super Admin can request an approximate Photon lookup",
    },
    { label: "Tax ID", value: kyc?.taxId ?? "Not provided" },
    {
      label: "KYC status",
      value: kyc?.status ?? "Not submitted",
    },
    {
      label: "KYC submitted",
      value: kyc?.submittedAt ? dateFormat.format(kyc.submittedAt) : "Not submitted",
    },
    {
      label: "KYC reviewed",
      value: kyc?.reviewedAt ? dateFormat.format(kyc.reviewedAt) : "Not reviewed",
    },
    { label: "KYC review reason", value: kyc?.reviewReason ?? "No reason recorded" },
    {
      label: "Payout account holder",
      value: profile?.accountName ?? "Not configured",
    },
    { label: "Payout currency", value: profile?.currency ?? "Not configured" },
    { label: "Bank", value: profile?.bankName ?? "Not provided" },
    {
      label: "Bank account (masked)",
      value: maskDestination(profile?.bankAccountNumber) || "Not provided",
    },
    {
      label: "Mobile money provider",
      value: profile?.mobileMoneyProvider ?? "Not provided",
    },
    {
      label: "Mobile money number (masked)",
      value: maskDestination(profile?.mobileMoneyNumber) || "Not provided",
    },
    {
      label: "Payout verification",
      value: profile ? (profile.isVerified ? "Verified" : "Unverified") : "Not configured",
    },
    {
      label: "Earnings and settlements",
      value:
        "Not available; no settlement workflow or approved commission configuration is connected",
    },
    {
      label: "Recent products (up to 20)",
      value: products.length
        ? products
            .map(
              (product) =>
                `${product.name} · ${product.price.toLocaleString("en-RW")} RWF · stock ${product.stockQuantity} · ${product.isPublished ? "Published" : "Unpublished"}`,
            )
            .join("\n")
        : "No products submitted",
    },
    {
      label: "Recent order items (up to 20)",
      value: orders.length
        ? orders
            .map(
              (item) =>
                `Order #${item.order.id.slice(-8).toUpperCase()} · ${item.productName} · ${item.order.status} · ${item.quantity} item(s) · ${item.lineTotal.toLocaleString("en-RW")} RWF`,
            )
            .join("\n")
        : "No seller order items recorded",
    },
    {
      label: "Merchant staff",
      value: merchant.merchantStaffMemberships.length
        ? merchant.merchantStaffMemberships
            .map(
              (staff) =>
                `${staff.user.name} · ${staff.user.email} · ${staff.role} · ${staff.status} · ${[staff.canManageProducts ? "Products" : null, staff.canManageOrders ? "Orders" : null, staff.canManageStaff ? "Staff" : null, staff.canManageFinancialProfile ? "Finance" : null].filter(Boolean).join(", ") || "No permissions"}`,
            )
            .join("\n")
        : "No merchant staff assignments",
    },
    {
      label: "Recent audit history (up to 40)",
      value: auditRows.length
        ? auditRows
            .map(
              (row) =>
                `${dateFormat.format(row.date)} · ${row.label} · ${row.detail}`,
            )
            .join("\n")
        : "No audit history recorded",
    },
  ];
}

export default async function MerchantDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ id }, paramsSearch] = await Promise.all([params, searchParams]);
  const tabValue = Array.isArray(paramsSearch.tab) ? paramsSearch.tab[0] : paramsSearch.tab;
  const tab = ["overview", "business", "location", "products", "orders", "staff", "payments", "earnings", "verification", "audit"].includes(tabValue ?? "") ? tabValue ?? "overview" : "overview";
  const data = await getSuperAdminMerchantDetail(id);
  if (!data) notFound();
  const { merchant, products, orders, accessAudit, kycAudit } = data;
  const kyc = merchant.merchantKyc;
  const geocodedLocation =
    kyc &&
    kyc.geocodedAddress === kyc.businessAddress &&
    kyc.geocodedLatitude !== null &&
    kyc.geocodedLongitude !== null
      ? {
          id: kyc.id,
          label: kyc.businessName,
          latitude: kyc.geocodedLatitude,
          longitude: kyc.geocodedLongitude,
          geocodedAt: kyc.geocodedAt,
        }
      : null;
  const hasGeocodedLocation = geocodedLocation !== null;
  const recordFields = getMerchantRecordFields(data);
  const mapLocations: GeocodedMapPoint[] = hasGeocodedLocation
    ? [{ ...geocodedLocation, kind: "merchant" }]
    : [];
  const tabs = [
    ["overview", "Overview"], ["business", "Business"], ["location", "Location"],
    ["products", "Products"], ["orders", "Orders"], ["staff", "Staff"],
    ["payments", "Payments"], ["earnings", "Earnings"],
    ["verification", "Verification"], ["audit", "Audit History"],
  ];
  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div><div className="super-admin-breadcrumb">Workspace / Merchant Management / Merchant Details</div><h1>{merchant.name}</h1><p>{merchant.email} · {merchant.isSuspended ? "Suspended" : "Active"}</p></div>
        <Link className="super-admin-back-action" href="/super-admin/merchants"><ArrowLeft size={16} /> Back to merchants</Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand"><Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} /><div><strong>ILPhotoX Shop</strong><span>Super Admin · Merchant details</span></div></header>
        <nav className="super-admin-detail-tabs" aria-label="Merchant detail sections">
          {tabs.map(([value, label]) => <Link aria-current={tab === value ? "page" : undefined} className={tab === value ? "is-active" : ""} href={`/super-admin/merchants/${encodeURIComponent(id)}?tab=${value}`} key={value}>{label}</Link>)}
        </nav>
        {tab === "overview" && <dl className="super-admin-record-fields"><div className="super-admin-record-field"><dt>Full name</dt><dd>{merchant.name}</dd></div><div className="super-admin-record-field"><dt>Email</dt><dd>{merchant.email}</dd></div><div className="super-admin-record-field"><dt>Phone</dt><dd>{merchant.phone ?? "Not provided"}</dd></div><div className="super-admin-record-field"><dt>Account state</dt><dd>{merchant.isAnonymized ? "Anonymized" : merchant.archivedAt ? "Archived" : merchant.isSuspended ? "Suspended" : merchant.isActive ? "Active" : "Inactive"}</dd></div><div className="super-admin-record-field"><dt>Registered</dt><dd>{dateFormat.format(merchant.createdAt)}</dd></div><div className="super-admin-record-field"><dt>Last login</dt><dd>{merchant.lastLoginAt ? dateFormat.format(merchant.lastLoginAt) : "Not recorded"}</dd></div></dl>}
        {tab === "business" && <dl className="super-admin-record-fields"><div className="super-admin-record-field"><dt>Business name</dt><dd>{merchant.merchantKyc?.businessName ?? "Not submitted"}</dd></div><div className="super-admin-record-field"><dt>Owner</dt><dd>{merchant.merchantKyc?.ownerFullName ?? "Not submitted"}</dd></div><div className="super-admin-record-field"><dt>Business address</dt><dd>{merchant.merchantKyc?.businessAddress ?? "Not submitted"}</dd></div><div className="super-admin-record-field"><dt>Tax ID</dt><dd>{merchant.merchantKyc?.taxId ?? "Not provided"}</dd></div></dl>}
        {tab === "location" && <><dl className="super-admin-record-fields"><div className="super-admin-record-field"><dt>Submitted location</dt><dd>{kyc?.businessAddress ?? "Not submitted"}</dd></div><div className="super-admin-record-field"><dt>Geocoding</dt><dd>{geocodedLocation ? `Approximate Photon coordinates${geocodedLocation.geocodedAt ? ` saved ${dateFormat.format(geocodedLocation.geocodedAt)}` : ""}; verify before relying on them.` : "No coordinates have been saved."}</dd></div><div className="super-admin-record-field"><dt>Coordinates</dt><dd>{geocodedLocation ? `${geocodedLocation.latitude}, ${geocodedLocation.longitude}` : "Not available"}</dd></div></dl>{hasGeocodedLocation ? <SuperAdminLocationMap locations={mapLocations} /> : <p className="super-admin-data-note" role="note">To send this address to Photon, use the per-address consent control on the <Link href="/super-admin/merchants/merchant-locations">Merchant Locations</Link> page.</p>}</>}
        {tab === "products" && <div className="super-admin-detail-list">{products.length ? products.map((product) => <div key={product.id}><strong>{product.name}</strong><span>{product.price.toLocaleString("en-RW")} RWF · stock {product.stockQuantity} · {product.isPublished ? "Published" : "Unpublished"}</span><Link className="super-admin-view-action" href={`/super-admin/records/products/${encodeURIComponent(product.id)}`}><Eye size={15} /> View</Link></div>) : <p>No products submitted.</p>}</div>}
        {tab === "orders" && <div className="super-admin-detail-list">{orders.length ? orders.map((item) => <div key={item.id}><strong>{item.productName}</strong><span>Order #{item.order.id.slice(-8).toUpperCase()} · {item.order.status} · {item.quantity} item(s) · {item.lineTotal.toLocaleString("en-RW")} RWF</span><Link className="super-admin-view-action" href={`/super-admin/records/orders/${encodeURIComponent(item.order.id)}`}><Eye size={15} /> View</Link></div>) : <p>No seller order items recorded.</p>}</div>}
        {tab === "staff" && <div className="super-admin-detail-list">{merchant.merchantStaffMemberships.length ? merchant.merchantStaffMemberships.map((staff) => <div key={staff.id}><strong>{staff.user.name}</strong><span>{staff.user.email} · {staff.role} · {staff.status} · {[staff.canManageProducts ? "Products" : null, staff.canManageOrders ? "Orders" : null, staff.canManageStaff ? "Staff" : null, staff.canManageFinancialProfile ? "Finance" : null].filter(Boolean).join(", ") || "No permissions"}</span></div>) : <p>No merchant staff assignments.</p>}</div>}
        {tab === "payments" && <dl className="super-admin-record-fields"><div className="super-admin-record-field"><dt>Payout destination</dt><dd>{merchant.merchantFinancialProfile ? `${merchant.merchantFinancialProfile.accountName} · ${merchant.merchantFinancialProfile.currency}` : "Not configured"}</dd></div><div className="super-admin-record-field"><dt>Bank</dt><dd>{merchant.merchantFinancialProfile?.bankName ?? "Not provided"} {merchant.merchantFinancialProfile?.bankAccountNumber ? `· ${maskDestination(merchant.merchantFinancialProfile.bankAccountNumber)}` : ""}</dd></div><div className="super-admin-record-field"><dt>Mobile money</dt><dd>{merchant.merchantFinancialProfile?.mobileMoneyProvider ?? "Not provided"} {merchant.merchantFinancialProfile?.mobileMoneyNumber ? `· ${maskDestination(merchant.merchantFinancialProfile.mobileMoneyNumber)}` : ""}</dd></div><div className="super-admin-record-field"><dt>Verification</dt><dd>{merchant.merchantFinancialProfile?.isVerified ? "Verified" : "Unverified"}</dd></div></dl>}
        {tab === "earnings" && <p className="super-admin-data-note" role="note">Merchant earnings and settlement balances are not available: the system has no settlement workflow or approved commission configuration.</p>}
        {tab === "verification" && <dl className="super-admin-record-fields"><div className="super-admin-record-field"><dt>KYC status</dt><dd>{merchant.merchantKyc?.status ?? "Not submitted"}</dd></div><div className="super-admin-record-field"><dt>Submitted</dt><dd>{merchant.merchantKyc?.submittedAt ? dateFormat.format(merchant.merchantKyc.submittedAt) : "Not submitted"}</dd></div><div className="super-admin-record-field"><dt>Reviewed</dt><dd>{merchant.merchantKyc?.reviewedAt ? dateFormat.format(merchant.merchantKyc.reviewedAt) : "Not reviewed"}</dd></div><div className="super-admin-record-field"><dt>Review reason</dt><dd>{merchant.merchantKyc?.reviewReason ?? "No reason recorded"}</dd></div></dl>}
        {tab === "audit" && <div className="super-admin-detail-list">{[...accessAudit.map((row) => ({ id: row.id, label: `${row.action === "suspended" ? "Suspended" : "Reactivated"} by ${row.actor.name}`, detail: row.reason ?? "No reason recorded", date: row.createdAt })), ...kycAudit.map((row) => ({ id: row.id, label: `KYC ${kycActionLabel(row.action)} by ${row.actor.name}`, detail: row.reason ?? "No reason recorded", date: row.createdAt }))].sort((a, b) => b.date.getTime() - a.date.getTime()).map((row) => <div key={row.id}><strong>{row.label}</strong><span>{row.detail}</span><small>{dateFormat.format(row.date)}</small></div>)}</div>}
        <SuperAdminRecordActions
          fields={recordFields}
          recordId={merchant.id}
          title={`Merchant record — ${merchant.name}`}
        />
      </article>
    </div>
  );
}
