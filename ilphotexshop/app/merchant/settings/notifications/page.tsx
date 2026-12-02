import type { Metadata } from "next";
import MerchantPreferencesForm from "@/components/merchant/preferences-form";
import MerchantSettingsSection from "@/components/merchant/settings-section";

export const metadata: Metadata = { title: "Notification Settings | Merchant portal" };

export default function MerchantNotificationSettingsPage() {
  return (
    <MerchantSettingsSection
      description="Choose which order alerts appear in the merchant workspace."
      title="Notification Settings"
    >
      <MerchantPreferencesForm section="notifications" />
    </MerchantSettingsSection>
  );
}
