import type { Metadata } from "next";
import { SlidersHorizontal } from "lucide-react";
import MarketplaceSettingsForm, {
  type MarketplaceSettings,
} from "@/components/super-admin/marketplace-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getMarketplaceSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Marketplace settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function MarketplaceSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/marketplace");
  const settings = await getMarketplaceSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / System Settings / Marketplace</div>
          <h1>Marketplace Settings</h1>
          <p>Control registration, publishing, reviews and cart behavior.</p>
        </div>
        <SlidersHorizontal aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Changes apply to future registration and publication actions. Existing
        accounts and published listings remain unchanged.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <MarketplaceSettingsForm
          settings={settings as MarketplaceSettings}
        />
      </section>
    </div>
  );
}
