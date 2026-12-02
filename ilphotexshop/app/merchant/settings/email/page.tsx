import type { Metadata } from "next";
import MerchantPreferencesForm from "@/components/merchant/preferences-form";
import MerchantSettingsSection from "@/components/merchant/settings-section";

export const metadata: Metadata = { title: "Email Preferences | Merchant portal" };

export default function MerchantEmailSettingsPage() {
  return (
    <MerchantSettingsSection
      description="Control merchant order updates sent to your account email."
      title="Email Preferences"
    >
      <MerchantPreferencesForm section="email" />
    </MerchantSettingsSection>
  );
}
