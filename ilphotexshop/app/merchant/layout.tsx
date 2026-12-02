import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import MerchantAppShell from "@/components/merchant/app-shell";
import {
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
} from "@/lib/authorization";
import MerchantLoadingState from "@/components/merchant/loading-state";
import "./merchant.css";

export const metadata: Metadata = {
  title: "Merchant portal | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default function MerchantLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <AuthenticatedMerchantLayout>{children}</AuthenticatedMerchantLayout>
    </Suspense>
  );
}

async function AuthenticatedMerchantLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const seller = await requireMerchantPageUser();
  const permissions = await getMerchantWorkspacePermissions(seller.id);
  return (
    <MerchantAppShell
      permissions={permissions}
      userEmail={seller.email}
      userName={seller.name}
    >
      <Suspense fallback={<MerchantLoadingState />}>{children}</Suspense>
    </MerchantAppShell>
  );
}
