import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import TaxSettingsForm from "@/components/super-admin/tax-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getTaxSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = { title: "Tax configuration | ILPhotoX Shop" };

export default async function TaxSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/tax");
  const settings = await getTaxSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div><div className="super-admin-breadcrumb">Workspace / System Settings / Tax Configuration</div><h1>Tax Configuration</h1><p>Configure platform tax name, rate, registration and pricing method.</p></div>
        <ReceiptText aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">Tax settings are applied only to future orders. Delivered or existing orders retain their captured tax values.</div>
      <section className="super-admin-panel super-admin-profile-edit-panel"><TaxSettingsForm settings={settings} /></section>
    </div>
  );
}
