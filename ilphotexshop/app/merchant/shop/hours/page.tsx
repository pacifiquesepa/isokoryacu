import type { Metadata } from "next";
import { Suspense } from "react";
import { Clock3 } from "lucide-react";
import MerchantShopForm from "@/components/merchant/shop-form";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { getMerchantShopProfile } from "@/lib/data-access/merchant-shop";

export const metadata: Metadata = { title: "Business Hours | Merchant portal" };

export default function MerchantShopHoursPage() {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading business hours…</div>}>
      <MerchantShopHoursContent />
    </Suspense>
  );
}

async function MerchantShopHoursContent() {
  const merchant = await requireMerchantPageUser("/merchant/shop/hours");
  await requireMerchantWorkspacePermission("shop.manage");
  const profile = await getMerchantShopProfile(merchant);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / My Shop / Business hours</div>
          <h1><Clock3 size={24} /> Business hours</h1>
          <p>Set the weekly opening schedule customers see on your public shop.</p>
        </div>
      </div>
      <section className="merchant-panel merchant-form-panel merchant-shop-panel">
        <MerchantShopForm profile={profile} section="hours" />
      </section>
    </div>
  );
}
