import type { Metadata } from "next";
import { Image as ImageIcon } from "lucide-react";
import BrandingSettingsForm from "@/components/super-admin/branding-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getBrandingSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Branding settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function BrandingSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/branding");
  const settings = await getBrandingSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Settings / Branding &amp; Logo
          </div>
          <h1>Branding &amp; Logo</h1>
          <p>Configure platform logos, favicon, login branding and footer content.</p>
        </div>
        <ImageIcon aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Use local paths such as /logo.png or HTTPS image URLs. External URLs must
        allow browser image loading.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <BrandingSettingsForm settings={settings} />
      </section>
    </div>
  );
}
