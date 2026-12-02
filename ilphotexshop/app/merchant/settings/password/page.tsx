import type { Metadata } from "next";
import CustomerPasswordForm from "@/components/customer/customer-password-form";
import MerchantSettingsSection from "@/components/merchant/settings-section";

export const metadata: Metadata = { title: "Change Password | Merchant portal" };

export default function MerchantPasswordSettingsPage() {
  return (
    <MerchantSettingsSection
      description="Update the password for the account you are currently signed in with."
      title="Change Password"
    >
      <CustomerPasswordForm />
    </MerchantSettingsSection>
  );
}
