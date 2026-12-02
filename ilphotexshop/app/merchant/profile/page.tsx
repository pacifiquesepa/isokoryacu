import { Suspense } from "react";
import type { Metadata } from "next";
import { Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import MerchantProfileForm from "@/components/merchant/profile-form";
import { requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import { getMerchantProfile } from "@/lib/data-access/merchant-dashboard";
import { getMerchantShopProfile } from "@/lib/data-access/merchant-shop";
import Link from "next/link";

export const metadata: Metadata = {
  title: "My account | Merchant portal",
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export default function MerchantProfilePage() {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading your account…</div>}>
      <MerchantProfileContent />
    </Suspense>
  );
}

async function MerchantProfileContent() {
  await requireMerchantWorkspacePermission("profile.manage");
  const seller = await requireMerchantPageUser();
  const [profile, shop] = await Promise.all([
    getMerchantProfile(seller),
    getMerchantShopProfile(seller),
  ]);
  const address = [
    shop.businessAddress,
    shop.village,
    shop.cell,
    shop.sector,
    shop.district,
    shop.province,
    shop.country,
  ].filter((value): value is string => Boolean(value)).join(", ");

  return (
    <div className="merchant-page" id="personal-information">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / My account</div>
          <h1>My account</h1>
          <p>View the details associated with your seller account.</p>
        </div>
      </div>
      <section className="merchant-panel merchant-profile-card" id="email-phone">
        <div className="merchant-profile-avatar">
          <UserRound aria-hidden="true" size={28} />
        </div>
        <div className="merchant-profile-heading">
          <h2>{profile?.name ?? seller.name}</h2>
          <span><ShieldCheck aria-hidden="true" size={15} /> Seller account</span>
        </div>
        <dl className="merchant-profile-details">
          <div>
            <dt><Mail aria-hidden="true" size={16} /> Email</dt>
            <dd>{profile?.email ?? seller.email}</dd>
          </div>
          <div>
            <dt><Phone aria-hidden="true" size={16} /> Phone</dt>
            <dd>{profile?.phone || "Not provided"}</dd>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>{profile ? dateFormat.format(profile.createdAt) : "—"}</dd>
          </div>
        </dl>
      </section>
      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading">
          <div>
            <h2>Edit profile</h2>
            <p>Update the name and phone number for your seller account.</p>
          </div>
        </div>
        <MerchantProfileForm
          name={profile?.name ?? seller.name}
          phone={profile?.phone ?? null}
        />
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="address">
        <div className="merchant-panel-heading">
          <div><h2>Business address</h2><p>Your shop location shown to customers and used for verification.</p></div>
          <Link className="merchant-secondary-action" href="/merchant/shop/location">Edit address</Link>
        </div>
        <dl className="merchant-detail-list">
          <div><dt>Address</dt><dd>{address || "Not provided"}</dd></div>
          <div><dt>Country</dt><dd>{shop.country}</dd></div>
          <div><dt>Province</dt><dd>{shop.province || "Not provided"}</dd></div>
          <div><dt>District</dt><dd>{shop.district || "Not provided"}</dd></div>
          <div><dt>Sector</dt><dd>{shop.sector || "Not provided"}</dd></div>
          <div><dt>Cell</dt><dd>{shop.cell || "Not provided"}</dd></div>
          <div><dt>Village</dt><dd>{shop.village || "Not provided"}</dd></div>
        </dl>
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="business-documents">
        <div className="merchant-panel-heading">
          <div><h2>Business documents</h2><p>Verification documents are kept secure and cannot be downloaded from this page.</p></div>
        </div>
        <dl className="merchant-detail-list">
          <div><dt>Owner / applicant</dt><dd>{shop.ownerFullName || "Not provided"}</dd></div>
          <div><dt>Tax identification number</dt><dd>{shop.taxId || "Not provided"}</dd></div>
          <div><dt>Documents on file</dt><dd>{shop.verificationStatus === "not_submitted" ? "No verification submitted" : "Business registration and owner identity submitted"}</dd></div>
        </dl>
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="verification-status">
        <div className="merchant-panel-heading">
          <div><h2>Verification status</h2><p>{shop.reverificationRequired ? "Updated business documents are required." : "Current merchant business verification state."}</p></div>
          <Link className="merchant-secondary-action" href="/merchant/shop">View verification</Link>
        </div>
        <span className={`merchant-status is-${shop.verificationStatus === "approved" ? "fulfilled" : shop.verificationStatus === "pending" ? "pending" : "cancelled"}`}>
          {shop.verificationStatus === "approved" ? "Verified" : shop.verificationStatus === "pending" ? "Under review" : "Not submitted"}
        </span>
        {shop.reviewReason && <p className="merchant-list-note">{shop.reviewReason}</p>}
      </section>
    </div>
  );
}
