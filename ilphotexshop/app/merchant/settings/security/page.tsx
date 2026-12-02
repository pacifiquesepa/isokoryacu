import type { Metadata } from "next";
import TwoFactorSettings from "@/components/account/two-factor-settings";
import MerchantSettingsSection from "@/components/merchant/settings-section";
import { requireAuthenticatedUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Two-Factor Authentication | Merchant portal" };

export default async function MerchantSecurityPage() {
  const user = await requireAuthenticatedUser();
  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { twoFactorEnabled: true },
  });
  if (!account) throw new Error("Signed-in account was not found");
  return (
    <MerchantSettingsSection
      description="Add an extra verification step to your own account sign-in."
      title="Two-Factor Authentication"
    >
      <TwoFactorSettings enabled={account.twoFactorEnabled} />
    </MerchantSettingsSection>
  );
}
