import { Suspense } from "react";
import type { Metadata } from "next";
import { getMerchantShopProfile } from "@/lib/data-access/merchant-shop";
import { requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import MerchantShopForm from "@/components/merchant/shop-form";

export const metadata: Metadata = {
  title: "My Shop | Merchant portal",
};

export default function MerchantShopPage() {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading your shop…</div>}>
      <MerchantShopContent />
    </Suspense>
  );
}

async function MerchantShopContent() {
  const seller = await requireMerchantPageUser("/merchant/shop");
  await requireMerchantWorkspacePermission("shop.manage");
  const profile = await getMerchantShopProfile(seller);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / My Shop</div>
          <h1>Shop profile</h1>
          <p>Manage your shop identity, description and customer contact details.</p>
        </div>
      </div>
      <section className="merchant-panel merchant-form-panel merchant-shop-panel">
        <MerchantShopForm profile={profile} section="profile" />
      </section>
    </div>
  );
}
