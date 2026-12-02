import type { Metadata } from "next";
import { Headphones } from "lucide-react";
import SupportSettingsForm from "@/components/super-admin/support-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getSupportSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Support contact settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function SupportSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/support");
  const settings = await getSupportSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Settings / Support Contact
          </div>
          <h1>Support Contact Settings</h1>
          <p>Configure the support channels shown to customers and merchants.</p>
        </div>
        <Headphones aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        These values replace hard-coded support phone and WhatsApp contacts across
        the storefront and checkout.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <SupportSettingsForm settings={settings} />
      </section>
    </div>
  );
}
