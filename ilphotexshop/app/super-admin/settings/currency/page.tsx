import type { Metadata } from "next";
import { BadgeDollarSign } from "lucide-react";
import CurrencySettingsForm from "@/components/super-admin/currency-settings-form";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getCurrencySystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Currency settings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function CurrencySettingsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/settings/currency");
  const settings = await getCurrencySystemSettings();
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / System Settings / Currency</div>
          <h1>Currency Settings</h1>
          <p>Configure the marketplace display currency and number format.</p>
        </div>
        <BadgeDollarSign aria-hidden="true" size={25} />
      </div>
      <div className="super-admin-data-note" role="note">
        Currency settings control display formatting. Automatic exchange rates
        and checkout conversion require a payment-provider integration.
      </div>
      <section className="super-admin-panel super-admin-profile-edit-panel">
        <CurrencySettingsForm settings={{
          currency: settings.currency,
          supportedCurrencies: settings.supportedCurrencies,
          decimalPlaces: settings.decimalPlaces,
          thousandsSeparator: settings.thousandsSeparator,
          currencyPosition: settings.currencyPosition,
        }} />
      </section>
    </div>
  );
}
