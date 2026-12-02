import type { Metadata } from "next";
import { Mail } from "lucide-react";
import EmailSettingsForm from "@/components/super-admin/email-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getEmailSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = { title: "Email configuration | ILPhotoX Shop" };

export default async function EmailSettingsPage() {
  const admin = await requireSuperAdminOnlyPageUser("/super-admin/settings/email");
  const settings = await getEmailSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div><div className="super-admin-breadcrumb">Workspace / System Settings / Email Configuration</div><h1>Email Configuration</h1><p>Configure SMTP delivery for verification and order notification emails.</p></div>
        <Mail aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">SMTP password is managed through deployment environment `SMTP_PASSWORD`. Restart the worker after changing provider credentials.</div>
      <section className="super-admin-panel super-admin-profile-edit-panel"><EmailSettingsForm adminEmail={admin.email} settings={settings} /></section>
    </div>
  );
}
