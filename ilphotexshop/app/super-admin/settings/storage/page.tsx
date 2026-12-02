import type { Metadata } from "next";
import { Database } from "lucide-react";
import StorageSettingsForm from "@/components/super-admin/storage-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getStorageSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = { title: "Storage and cache settings | ILPhotoX Shop" };

export default async function StorageSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/storage");
  const settings = await getStorageSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div><div className="super-admin-breadcrumb">Workspace / System Settings / Storage &amp; Cache</div><h1>Storage &amp; Cache Settings</h1><p>Configure upload limits and cache behavior.</p></div>
        <Database aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">Upload limits apply to future uploads. Redis cache requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.</div>
      <section className="super-admin-panel super-admin-profile-edit-panel"><StorageSettingsForm settings={settings} /></section>
    </div>
  );
}
