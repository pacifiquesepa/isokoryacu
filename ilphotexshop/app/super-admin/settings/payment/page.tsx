import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import PaymentSettingsForm from "@/components/super-admin/payment-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getPaymentSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Payment configuration | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function PaymentSettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/payment");
  const settings = await getPaymentSystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / System Settings / Payment Configuration</div>
          <h1>Payment Configuration</h1>
          <p>Configure tax, platform commission, settlement and refund policies.</p>
        </div>
        <CreditCard aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Commission and tax values are percentages expressed in basis points.
        Category/subcategory overrides remain authoritative where configured.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <PaymentSettingsForm settings={settings} />
      </section>
    </div>
  );
}
