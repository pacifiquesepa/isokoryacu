import type { Metadata } from "next";
import { Bell } from "lucide-react";
import NotificationPreferencesForm from "@/components/super-admin/notification-preferences-form";
import { getSuperAdminPreferences } from "@/lib/data-access/super-admin-preferences";

export const metadata: Metadata = {
  title: "Notification preferences | ILPhotoX Shop",
};

export default async function SuperAdminNotificationPreferencesPage() {
  const preferences = await getSuperAdminPreferences();
  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Profile &amp; Account / Notification Preferences
          </div>
          <h1>Notification Preferences</h1>
          <p>Choose how this administrator account receives notifications.</p>
        </div>
        <Bell aria-hidden="true" size={25} />
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <NotificationPreferencesForm
          preferences={{
            notificationEmail: preferences.notificationEmail,
            notificationInApp: preferences.notificationInApp,
            securityAlertsEmail: preferences.securityAlertsEmail,
          }}
        />
      </section>
    </div>
  );
}
