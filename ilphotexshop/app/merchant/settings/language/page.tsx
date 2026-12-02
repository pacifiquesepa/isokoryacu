import type { Metadata } from "next";
import MerchantPreferencesForm from "@/components/merchant/preferences-form";
import MerchantSettingsSection from "@/components/merchant/settings-section";

export const metadata: Metadata = { title: "Language Preferences | Merchant portal" };

export default function MerchantLanguageSettingsPage() {
  return (
    <MerchantSettingsSection
      description="Choose the language used in merchant order notifications."
      title="Language Preferences"
    >
      <MerchantPreferencesForm section="language" />
    </MerchantSettingsSection>
  );
}
