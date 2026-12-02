"use client";

import Image from "next/image";
import Link from "next/link";

export type StorefrontBanner = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  hrefUrl: string | null;
  position: number;
};

export default function StorefrontBannerSlot({
  banners,
  placement,
}: {
  banners: StorefrontBanner[];
  placement: "category" | "checkout";
}) {
  if (!banners.length) return null;

  const label =
    placement === "category" ? "Category promotions" : "Checkout offers";

  return (
    <section
      aria-label={label}
      className={`storefront-banner-slot storefront-banner-slot--${placement}`}
    >
      {banners.map((banner) => (
        <article className="storefront-banner-card" key={banner.id}>
          <Image
            alt=""
            fill
            sizes="(max-width: 700px) 100vw, 1200px"
            src={banner.imageUrl}
            unoptimized
          />
          <div className="storefront-banner-copy">
            <h2>{banner.title}</h2>
            {banner.subtitle && <p>{banner.subtitle}</p>}
            {banner.hrefUrl && (
              <Link href={banner.hrefUrl}>Explore offer</Link>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
