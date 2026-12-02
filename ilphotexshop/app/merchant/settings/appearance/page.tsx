import type { Metadata } from "next";
import MerchantPreferencesForm from "@/components/merchant/preferences-form";
import MerchantSettingsSection from "@/components/merchant/settings-section";

export const metadata: Metadata = { title: "Personal Appearance | Merchant portal" };

export default function MerchantAppearanceSettingsPage() {
  return (
    <MerchantSettingsSection
      description="Choose a dashboard theme for the merchant workspace."
      title="Personal Appearance"
    >
      <MerchantPreferencesForm section="appearance" />
    </MerchantSettingsSection>
  );
}
