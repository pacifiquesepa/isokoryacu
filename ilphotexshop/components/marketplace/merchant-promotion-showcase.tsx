"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";

type MerchantCampaign = {
  id: string;
  name: string;
  description: string | null;
  kind: string;
};

type MerchantBanner = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  hrefUrl: string | null;
};

function recordCampaignEvent(campaignId: string, type: "view" | "click") {
  void fetch(`/api/marketing/campaigns/${encodeURIComponent(campaignId)}/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type }),
    keepalive: true,
  }).then((response) => {
    if (!response.ok) {
      console.error("Could not record merchant campaign activity", response.status);
    }
  }).catch((error: unknown) => {
    console.error("Could not record merchant campaign activity", error);
  });
}

export default function MerchantPromotionShowcase({
  banners,
  campaigns,
}: {
  banners: MerchantBanner[];
  campaigns: MerchantCampaign[];
}) {
  useEffect(() => {
    campaigns.forEach((campaign) => recordCampaignEvent(campaign.id, "view"));
  }, [campaigns]);

  if (!banners.length && !campaigns.length) return null;

  return (
    <section aria-label="Shop promotions" className="public-shop-promotions">
      {banners.map((banner) => (
        <article className="public-shop-promotion-banner" key={banner.id}>
          <Image
            alt=""
            fill
            sizes="(max-width: 600px) 100vw, 1200px"
            src={banner.imageUrl}
            unoptimized
          />
          <div className="public-shop-promotion-banner-copy">
            <h2>{banner.title}</h2>
            {banner.subtitle && <p>{banner.subtitle}</p>}
            {banner.hrefUrl && (
              <Link href={banner.hrefUrl}>Explore offer</Link>
            )}
          </div>
        </article>
      ))}
      {campaigns.length > 0 && (
        <div className="public-shop-promotion-grid">
          {campaigns.map((campaign) => (
            <article className="public-shop-promotion-card" key={campaign.id}>
              <span>{campaign.kind.replaceAll("_", " ")}</span>
              <h2>{campaign.name}</h2>
              {campaign.description && <p>{campaign.description}</p>}
              <Link
                href="#products"
                onClick={() => recordCampaignEvent(campaign.id, "click")}
              >
                Browse products
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
