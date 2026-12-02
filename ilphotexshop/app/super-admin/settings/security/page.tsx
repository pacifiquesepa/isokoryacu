import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import SecuritySettingsForm from "@/components/super-admin/security-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getSecuritySystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = { title: "Security configuration | ILPhotoX Shop" };

export default async function SecuritySettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/security");
  const settings = await getSecuritySystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading"><div><div className="super-admin-breadcrumb">Workspace / System Settings / Security Configuration</div><h1>Security Configuration</h1><p>Password, session, lockout and maintenance controls.</p></div><ShieldCheck aria-hidden="true" size={25} /></div>
      <div className="super-admin-data-note" role="note">Maintenance mode prevents normal storefront actions while an administrator remains authenticated.</div>
      <section className="super-admin-panel super-admin-profile-edit-panel"><SecuritySettingsForm settings={settings} /></section>
    </div>
  );
}
