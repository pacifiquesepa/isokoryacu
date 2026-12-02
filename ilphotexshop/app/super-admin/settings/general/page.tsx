import type { Metadata } from "next";
import { Settings } from "lucide-react";
import GeneralSettingsForm from "@/components/super-admin/general-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getGeneralSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "General settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function SuperAdminGeneralSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/general");
  const settings = await getGeneralSystemSettings();

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Settings / General Settings
          </div>
          <h1>General Settings</h1>
          <p>Configure platform identity and default regional formats.</p>
        </div>
        <Settings aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Administrators can change these settings. Regional defaults apply to
        newly loaded marketplace experiences; existing user preferences remain
        unchanged.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <GeneralSettingsForm settings={{
          systemName: settings.systemName,
          defaultLocale: settings.defaultLocale as "en" | "fr" | "rw",
          timezone: settings.timezone,
          currency: settings.currency as "RWF" | "USD" | "EUR",
          dateFormat: settings.dateFormat as "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD",
        }} />
      </section>
    </div>
  );
}
