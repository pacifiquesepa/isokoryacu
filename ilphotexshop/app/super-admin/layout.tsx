import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import SuperAdminAppShell from "@/components/super-admin/app-shell";
import AnnouncementFeed from "@/components/announcements/announcement-feed";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import "./super-admin.css";

export const metadata: Metadata = {
  title: "Administration | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function SuperAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading your workspace…</div>}>
      <AuthenticatedSuperAdminLayout>{children}</AuthenticatedSuperAdminLayout>
    </Suspense>
  );
}

async function AuthenticatedSuperAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const user = await requireSuperAdminPageUser();

  return (
    <SuperAdminAppShell
      userEmail={user.email}
      userName={user.name}
      userRole={user.role}
    >
      <Suspense fallback={null}>
        <AnnouncementFeed userId={user.id} />
      </Suspense>
      <Suspense fallback={<div className="super-admin-loading">Loading page…</div>}>
        {children}
      </Suspense>
    </SuperAdminAppShell>
  );
}
