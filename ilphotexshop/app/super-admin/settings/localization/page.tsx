import type { Metadata } from "next";
import { Languages } from "lucide-react";
import LocalizationSettingsForm from "@/components/super-admin/localization-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getLocalizationSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Language and localization | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function LocalizationSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/localization");
  const settings = await getLocalizationSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Settings / Language &amp; Localization
          </div>
          <h1>Language &amp; Localization</h1>
          <p>Configure default language, enabled locales and number formatting.</p>
        </div>
        <Languages aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Existing user language preferences remain independent. New sessions use
        the platform default until a user chooses another enabled language.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <LocalizationSettingsForm settings={{
          defaultLocale: settings.defaultLocale as "en" | "fr" | "rw",
          supportedLocales: settings.supportedLocales as ("en" | "fr" | "rw")[],
          localeSelectorEnabled: settings.localeSelectorEnabled,
          numberLocale: settings.numberLocale as "en-RW" | "fr-RW" | "rw-RW",
        }} />
      </section>
    </div>
  );
}
