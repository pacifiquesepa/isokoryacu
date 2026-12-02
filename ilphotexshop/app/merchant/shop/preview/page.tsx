import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Store } from "lucide-react";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { getMerchantShopProfile } from "@/lib/data-access/merchant-shop";

export const metadata: Metadata = {
  title: "Public Shop Preview | Merchant portal",
};

export default async function MerchantShopPreviewPage() {
  const merchant = await requireMerchantPageUser("/merchant/shop/preview");
  await requireMerchantWorkspacePermission("shop.manage");
  const profile = await getMerchantShopProfile(merchant);
  const shopUrl = `/shops/${encodeURIComponent(profile.slug)}`;

  return (
    <div className="merchant-page merchant-shop-preview-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / My Shop / Public Shop Preview</div>
          <h1><Store size={24} /> Public Shop Preview</h1>
          <p>Review how customers see your storefront in the marketplace.</p>
        </div>
        <Link
          className="merchant-primary-action"
          href={shopUrl}
          rel="noreferrer"
          target="_blank"
        >
          <ExternalLink aria-hidden="true" size={16} />
          Open public shop
        </Link>
      </div>

      <section className="merchant-panel merchant-shop-preview-panel">
        <div className="merchant-shop-preview-toolbar">
          <div className="merchant-shop-preview-store">
            {profile.hasLogo ? (
              <Image
                alt=""
                height={42}
                src={`/api/shops/${encodeURIComponent(profile.slug)}/media?type=logo&v=${encodeURIComponent(profile.updatedAt.toISOString())}`}
                unoptimized
                width={42}
              />
            ) : (
              <span className="merchant-shop-preview-store-icon">
                <Store aria-hidden="true" size={20} />
              </span>
            )}
            <span>
              <strong>{profile.name}</strong>
              <small>{profile.verificationStatus === "approved" ? "Verified shop" : "Marketplace storefront"}</small>
            </span>
          </div>
          <span className="merchant-shop-preview-address">{shopUrl}</span>
        </div>
        <iframe
          className="merchant-shop-preview-frame"
          src={shopUrl}
          title={`${profile.name} public storefront preview`}
        />
      </section>
    </div>
  );
}
