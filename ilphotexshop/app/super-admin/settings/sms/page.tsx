import type { Metadata } from "next";
import { MessageSquareText } from "lucide-react";
import SmsSettingsForm from "@/components/super-admin/sms-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getSmsSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = { title: "SMS configuration | ILPhotoX Shop" };

export default async function SmsSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/sms");
  const settings = await getSmsSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div><div className="super-admin-breadcrumb">Workspace / System Settings / SMS Configuration</div><h1>SMS Configuration</h1><p>Configure an SMS provider for campaigns and test delivery.</p></div>
        <MessageSquareText aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">SMS credentials use `SMS_API_KEY`. The generic API receives JSON fields: sender, recipient, message and provider.</div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <SmsSettingsForm adminPhone="" settings={settings} />
      </section>
    </div>
  );
}
