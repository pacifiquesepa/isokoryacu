import type { Metadata } from "next";
import { Type } from "lucide-react";
import TypographySettingsForm from "@/components/super-admin/typography-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getTypographySystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Typography settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function TypographySettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/typography");
  const settings = await getTypographySystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / System Settings / Typography</div>
          <h1>Typography Settings</h1>
          <p>Configure body text, heading fonts, text density and heading scale.</p>
        </div>
        <Type aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Saving typography settings updates future page rendering across the storefront and dashboards.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <TypographySettingsForm settings={{
          fontFamily: settings.fontFamily as "Geist" | "Arial" | "Verdana" | "Georgia",
          headingFontFamily: settings.headingFontFamily as "Geist" | "Arial" | "Verdana" | "Georgia",
          fontSize: settings.fontSize,
          lineHeight: settings.lineHeight as "compact" | "normal" | "relaxed",
          headingScale: settings.headingScale as "compact" | "balanced" | "large",
        }} />
      </section>
    </div>
  );
}
