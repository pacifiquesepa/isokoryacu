import type { Metadata } from "next";
import { Palette } from "lucide-react";
import AppearanceSettingsForm from "@/components/super-admin/appearance-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getAppearanceSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Appearance settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function AppearanceSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/appearance");
  const settings = await getAppearanceSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Settings / Appearance &amp; Theme
          </div>
          <h1>Appearance &amp; Theme Settings</h1>
          <p>Configure the platform color palette, typography and component shape.</p>
        </div>
        <Palette aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Theme values apply to the whole marketplace after saving and refreshing.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <AppearanceSettingsForm settings={{
          appearanceMode: settings.appearanceMode as "light" | "dark",
          primaryColor: settings.primaryColor,
          secondaryColor: settings.secondaryColor,
          sidebarColor: settings.sidebarColor,
          backgroundColor: settings.backgroundColor,
          textColor: settings.textColor,
          fontFamily: settings.fontFamily as "Geist" | "Arial" | "Verdana" | "Georgia",
          fontSize: settings.fontSize,
          buttonStyle: settings.buttonStyle as "rounded" | "pill" | "square",
          borderRadius: settings.borderRadius,
        }} />
      </section>
    </div>
  );
}
