import type { ReactNode } from "react";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";

export default async function SuperAdminMonitoringLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireSuperAdminOnlyPageUser("/super-admin/monitoring");
  return children;
}
