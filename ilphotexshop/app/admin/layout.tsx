import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import PageLoading from "@/components/shared/page-loading";
import { requireUserRole } from "@/lib/authorization";
import "../merchant/merchant.css";

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<PageLoading message="Loading admin workspace…" />}>
      <AuthenticatedAdminLayout>{children}</AuthenticatedAdminLayout>
    </Suspense>
  );
}

async function AuthenticatedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  await requireUserRole("admin");
  return children;
}
