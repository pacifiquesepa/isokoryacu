import type { Metadata } from "next";
import { Megaphone, TicketPercent } from "lucide-react";
import { getMerchantPromotionData } from "@/lib/data-access/merchant-portal";
import { prisma } from "@/lib/prisma";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import {
  MerchantBannerManager,
  MerchantCampaignManager,
  MerchantCouponManager,
  MerchantMarketingStatusToggle,
  MerchantProductDiscountManager,
} from "@/components/merchant/promotion-manager";

export const metadata: Metadata = { title: "Marketing & Promotions | Merchant portal" };

export default async function MerchantPromotionsPage() {
  await requireMerchantWorkspacePermission("marketing.manage");
  const data = await getMerchantPromotionData();
  const featured = data.featured[0];
  const products = await prisma.product.findMany({
    where: { ownerId: data.merchant.id, archivedAt: null },
    select: { id: true, name: true, price: true, previousPrice: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 500,
  });
  const dateFormat = new Intl.DateTimeFormat("en-RW", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div><div className="merchant-breadcrumb">Workspace / Marketing & Promotions</div><h1>Marketing & Promotions</h1><p>Review platform promotions and your shop&apos;s featured status.</p></div>
      </div>
      <section className="merchant-metrics">
        <article className="merchant-metric-card is-green"><span className="merchant-metric-top">Global active coupons</span><strong>{data.coupons}</strong></article>
        <article className="merchant-metric-card is-blue"><span className="merchant-metric-top">Active/scheduled campaigns</span><strong>{data.campaigns}</strong></article>
        <article className="merchant-metric-card is-yellow"><span className="merchant-metric-top">Active homepage banners</span><strong>{data.activeBanners}</strong></article>
        <article className="merchant-metric-card is-purple"><span className="merchant-metric-top">My coupon redemptions</span><strong>{data.couponRedemptions}</strong></article>
        <article className="merchant-metric-card is-green"><span className="merchant-metric-top">My campaign events</span><strong>{data.campaignEvents}</strong></article>
      </section>

      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2><TicketPercent size={18} /> Product discounts</h2><p>Set a lower sale price or remove an existing discount.</p></div></div>
        <MerchantProductDiscountManager products={products} />
      </section>

      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Create coupon</h2><p>Coupon is scoped only to this merchant shop.</p></div></div>
        <MerchantCouponManager />
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading"><div><h2>My coupons</h2><p>Usage and redemption analytics.</p></div></div>
        {data.merchantCoupons.length ? (
          <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Code</th><th>Name</th><th>Discount</th><th>Validity</th><th>Usage</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.merchantCoupons.map((coupon) => (
            <tr key={coupon.id}><td><strong>{coupon.code}</strong></td><td>{coupon.name}</td><td>{coupon.discountType === "percentage" ? `${coupon.discountValue}%` : `${coupon.discountValue.toLocaleString("en-RW")} RWF`}</td><td>{dateFormat.format(coupon.startsAt)}–{dateFormat.format(coupon.endsAt)}</td><td>{coupon._count.redemptions}/{coupon.usageLimit ?? "Unlimited"}</td><td><span className={`merchant-status is-${coupon.status}`}>{coupon.status}</span></td><td><MerchantMarketingStatusToggle kind="coupon" id={coupon.id} status={coupon.status} /></td></tr>
          ))}</tbody></table></div>
        ) : <div className="merchant-empty-state"><TicketPercent size={28} /><strong>No merchant coupons</strong><span>Create the first shop coupon above.</span></div>}
      </section>

      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Create campaign</h2><p>Shop campaign dates and status are recorded for promotion analytics.</p></div></div>
        <MerchantCampaignManager />
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading"><div><h2>My campaigns</h2><p>Views, clicks and conversions recorded by campaign events.</p></div></div>
        {data.merchantCampaigns.length ? (
          <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Name</th><th>Type</th><th>Validity</th><th>Status</th><th>Events</th><th>Action</th></tr></thead><tbody>{data.merchantCampaigns.map((campaign) => (
            <tr key={campaign.id}><td><strong>{campaign.name}</strong></td><td>{campaign.kind}</td><td>{dateFormat.format(campaign.startsAt)}–{dateFormat.format(campaign.endsAt)}</td><td><span className={`merchant-status is-${campaign.status}`}>{campaign.status}</span></td><td>{campaign._count.events}</td><td><MerchantMarketingStatusToggle kind="campaign" id={campaign.id} status={campaign.status} /></td></tr>
          ))}</tbody></table></div>
        ) : <div className="merchant-empty-state"><Megaphone size={28} /><strong>No merchant campaigns</strong><span>Create the first campaign above.</span></div>}
      </section>

      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Create shop banner</h2><p>Banner is scoped to this merchant and requires a valid image URL.</p></div></div>
        <MerchantBannerManager />
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading"><div><h2>My banners</h2><p>Shop banner placements managed in this workspace.</p></div></div>
        {data.merchantBanners.length ? (
          <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Title</th><th>Placement</th><th>Position</th><th>Validity</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.merchantBanners.map((banner) => (
            <tr key={banner.id}><td><strong>{banner.title}</strong>{banner.subtitle && <small>{banner.subtitle}</small>}</td><td>{banner.placement}</td><td>{banner.position}</td><td>{dateFormat.format(banner.startsAt)}–{dateFormat.format(banner.endsAt)}</td><td><span className={`merchant-status is-${banner.status}`}>{banner.status}</span></td><td><MerchantMarketingStatusToggle kind="banner" id={banner.id} status={banner.status} /></td></tr>
          ))}</tbody></table></div>
        ) : <div className="merchant-empty-state"><Megaphone size={28} /><strong>No merchant banners</strong><span>Create the first banner above.</span></div>}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="featured">
        <div className="merchant-panel-heading"><div><h2><Megaphone size={18} /> Featured shop status</h2><p>Featured placement is approved and managed by Super Admin.</p></div></div>
        {featured ? (
          <dl className="merchant-detail-list">
            <div><dt>Status</dt><dd>{featured.isActive ? "Featured" : "Not featured"}</dd></div>
            <div><dt>Position</dt><dd>{featured.position}</dd></div>
            <div><dt>Starts</dt><dd>{featured.startsAt.toLocaleString("en-RW")}</dd></div>
            <div><dt>Ends</dt><dd>{featured.endsAt ? featured.endsAt.toLocaleString("en-RW") : "No end date"}</dd></div>
          </dl>
        ) : (
          <div className="merchant-empty-state"><Megaphone size={28} /><strong>Not featured</strong><span>No active or historical featured listing is assigned to this shop.</span></div>
        )}
      </section>
      <div className="merchant-info-banner" role="note">Merchant promotions are isolated to this shop. Featured placement remains approved by Super Admin.</div>
    </div>
  );
}
