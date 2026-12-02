import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PageLoading from "@/components/shared/page-loading";
import { getSecuritySystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Maintenance | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function MaintenancePage() {
  return (
    <Suspense fallback={<PageLoading fullScreen message="Loading maintenance status…" />}>
      <MaintenanceContent />
    </Suspense>
  );
}

async function MaintenanceContent() {
  await connection();
  const security = await getSecuritySystemSettings();
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", textAlign: "center" }}>
      <section style={{ maxWidth: "560px" }}>
        <h1 style={{ marginBottom: "12px" }}>Maintenance in progress</h1>
        <p>{security.maintenanceMessage}</p>
        {security.maintenanceMode ? null : <Link href="/">Return to marketplace</Link>}
      </section>
    </main>
  );
}
