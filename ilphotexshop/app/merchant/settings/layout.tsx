import type { ReactNode } from "react";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";

export default async function MerchantSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireMerchantWorkspacePermission("settings.manage");
  return children;
}
