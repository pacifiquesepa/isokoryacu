import { Suspense } from "react";
import { connection } from "next/server";
import Marketplace from "@/components/marketplace/marketplace";
import AnnouncementFeed from "@/components/announcements/announcement-feed";
import PageLoading from "@/components/shared/page-loading";
import { getAuthenticatedUser } from "@/lib/authorization";
import {
  getActiveProductCategories,
  getPublishedProducts,
} from "@/lib/data-access/products";
import { getActiveStorefrontBanners } from "@/lib/data-access/merchant-shop";
import { getActiveStorefrontMarketing } from "@/lib/data-access/super-admin-marketing";

export default function Home() {
  return (
    <Suspense fallback={<PageLoading fullScreen message="Loading the marketplace…" />}>
      <ProductCatalog />
    </Suspense>
  );
}

async function ProductCatalog() {
  await connection();
  const [{ products }, categories, user, marketing, categoryBanners] = await Promise.all([
    getPublishedProducts({ limit: 100, offset: 0 }),
    getActiveProductCategories(),
    getAuthenticatedUser(),
    getActiveStorefrontMarketing(),
    getActiveStorefrontBanners("category"),
  ]);

  return (
    <Marketplace
      key={user?.id ?? "guest"}
      announcementSlot={<AnnouncementFeed userId={user?.id ?? null} />}
      products={products}
      categories={categories}
      userRole={user?.role ?? null}
      customerId={user?.role === "customer" ? user.id : null}
      marketing={marketing}
      categoryBanners={categoryBanners}
    />
  );
}
