import type { Metadata } from "next";
import { Megaphone, TicketPercent } from "lucide-react";
import { getMerchantPromotionData } from "@/lib/data-access/merchant-portal";
import { prisma } from "@/lib/prisma";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import FeaturedProductRequestManager from "@/components/merchant/featured-product-request-manager";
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
    select: {
      id: true,
      name: true,
      price: true,
      previousPrice: true,
      isPublished: true,
      isFeatured: true,
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 500,
  });
  const pendingRequestProductIds = new Set(
    data.featuredRequests
      .filter((request) => request.status === "pending")
      .map((request) => request.productId),
  );
  const eligibleFeaturedProducts = products
    .filter(
      (product) =>
        product.isPublished &&
        !product.isFeatured &&
        !pendingRequestProductIds.has(product.id),
    )
    .map(({ id, name }) => ({ id, name }));
  const promotionAnalytics = data.merchantCampaigns.map((campaign) => {
    const count = (type: string) => {
      const event = data.campaignEventCounts.find(
        (event) => event.campaignId === campaign.id && event.type === type,
      );
      return event && typeof event._count === "object"
        ? event._count._all ?? 0
        : 0;
    };
    const views = count("view");
    const clicks = count("click");
    const conversions = count("conversion");
    return {
      campaign,
      views,
      clicks,
      conversions,
      conversionRate: clicks ? (conversions / clicks) * 100 : 0,
    };
  });
  const specialOffers = data.merchantCampaigns.filter(
    (campaign) => campaign.kind === "special_offer",
  );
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

      <section className="merchant-panel merchant-form-panel" id="product-discounts">
        <div className="merchant-panel-heading"><div><h2><TicketPercent size={18} /> Product discounts</h2><p>Set a lower sale price or remove an existing discount.</p></div></div>
        <MerchantProductDiscountManager products={products} />
      </section>

      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Create coupon</h2><p>Coupon is scoped only to this merchant shop.</p></div></div>
        <MerchantCouponManager />
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="my-coupons">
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

      <section className="merchant-panel merchant-dashboard-section" id="scheduled-campaigns">
        <div className="merchant-panel-heading"><div><h2>My campaigns</h2><p>Views, clicks and conversions recorded by campaign events.</p></div></div>
        {data.merchantCampaigns.length ? (
          <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Name</th><th>Type</th><th>Validity</th><th>Status</th><th>Events</th><th>Action</th></tr></thead><tbody>{data.merchantCampaigns.map((campaign) => (
            <tr key={campaign.id}><td><strong>{campaign.name}</strong></td><td>{campaign.kind}</td><td>{dateFormat.format(campaign.startsAt)}–{dateFormat.format(campaign.endsAt)}</td><td><span className={`merchant-status is-${campaign.status}`}>{campaign.status}</span></td><td>{campaign._count.events}</td><td><MerchantMarketingStatusToggle kind="campaign" id={campaign.id} status={campaign.status} /></td></tr>
          ))}</tbody></table></div>
        ) : <div className="merchant-empty-state"><Megaphone size={28} /><strong>No merchant campaigns</strong><span>Create the first campaign above.</span></div>}
      </section>

      <section className="merchant-panel merchant-form-panel" id="featured-requests">
        <div className="merchant-panel-heading"><div><h2>Featured product requests</h2><p>Submit published products for Super Admin review.</p></div></div>
        <FeaturedProductRequestManager products={eligibleFeaturedProducts} />
        {data.featuredRequests.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Product</th><th>Requested</th><th>Status</th><th>Review note</th></tr></thead>
              <tbody>
                {data.featuredRequests.map((request) => (
                  <tr key={request.id}>
                    <td><strong>{request.product.name}</strong>{request.reason && <small>{request.reason}</small>}</td>
                    <td>{dateFormat.format(request.createdAt)}</td>
                    <td><span className={`merchant-status is-${request.status}`}>{request.status}</span></td>
                    <td>{request.reviewNote ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state"><Megaphone size={28} /><strong>No featured product requests</strong><span>Requests and Super Admin decisions will appear here.</span></div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="special-offers">
        <div className="merchant-panel-heading"><div><h2>Special offers</h2><p>Shop offers you created as special-offer campaigns.</p></div></div>
        {specialOffers.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Offer</th><th>Validity</th><th>Status</th><th>Events</th><th>Action</th></tr></thead>
              <tbody>
                {specialOffers.map((campaign) => (
                  <tr key={campaign.id}>
                    <td><strong>{campaign.name}</strong>{campaign.description && <small>{campaign.description}</small>}</td>
                    <td>{dateFormat.format(campaign.startsAt)}–{dateFormat.format(campaign.endsAt)}</td>
                    <td><span className={`merchant-status is-${campaign.status}`}>{campaign.status}</span></td>
                    <td>{campaign._count.events}</td>
                    <td><MerchantMarketingStatusToggle kind="campaign" id={campaign.id} status={campaign.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="merchant-empty-state"><Megaphone size={28} /><strong>No special offers yet</strong><span>Create a campaign and choose “Special offer” as its type.</span></div>}
      </section>

      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Create shop banner</h2><p>Banner is scoped to this merchant and requires a valid image URL.</p></div></div>
        <MerchantBannerManager />
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="shop-banners">
        <div className="merchant-panel-heading"><div><h2>My banners</h2><p>Shop banner placements managed in this workspace.</p></div></div>
        {data.merchantBanners.length ? (
          <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Title</th><th>Placement</th><th>Position</th><th>Validity</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.merchantBanners.map((banner) => (
            <tr key={banner.id}><td><strong>{banner.title}</strong>{banner.subtitle && <small>{banner.subtitle}</small>}</td><td>{banner.placement}</td><td>{banner.position}</td><td>{dateFormat.format(banner.startsAt)}–{dateFormat.format(banner.endsAt)}</td><td><span className={`merchant-status is-${banner.status}`}>{banner.status}</span></td><td><MerchantMarketingStatusToggle kind="banner" id={banner.id} status={banner.status} /></td></tr>
          ))}</tbody></table></div>
        ) : <div className="merchant-empty-state"><Megaphone size={28} /><strong>No merchant banners</strong><span>Create the first banner above.</span></div>}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="promotion-analytics">
        <div className="merchant-panel-heading"><div><h2>Promotion analytics</h2><p>Campaign engagement and merchant coupon redemptions recorded for this shop.</p></div></div>
        {promotionAnalytics.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Campaign</th><th>Views</th><th>Clicks</th><th>Conversions</th><th>Conversion rate</th></tr></thead>
              <tbody>
                {promotionAnalytics.map((entry) => (
                  <tr key={entry.campaign.id}>
                    <td><strong>{entry.campaign.name}</strong><small>{entry.campaign.kind} · {entry.campaign.status}</small></td>
                    <td>{entry.views}</td>
                    <td>{entry.clicks}</td>
                    <td>{entry.conversions}</td>
                    <td>{entry.conversionRate.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state"><Megaphone size={28} /><strong>No campaign analytics yet</strong><span>Views, clicks and conversions appear as shoppers interact with active campaigns.</span></div>
        )}
        {data.merchantCoupons.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Coupon</th><th>Redemptions</th><th>Usage limit</th></tr></thead>
              <tbody>
                {data.merchantCoupons.map((coupon) => (
                  <tr key={coupon.id}>
                    <td><strong>{coupon.code}</strong></td>
                    <td>{coupon._count.redemptions}</td>
                    <td>{coupon.usageLimit ?? "Unlimited"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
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
