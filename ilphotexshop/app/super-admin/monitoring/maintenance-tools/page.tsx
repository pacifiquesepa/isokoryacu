import type { Metadata } from "next";
import { Wrench, ShieldCheck, Cog, Clock3 } from "lucide-react";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getSecuritySystemSettings } from "@/lib/data-access/super-admin-settings";
import { prisma } from "@/lib/prisma";
import MaintenanceToolsActions from "@/components/super-admin/maintenance-tools-actions";

export const metadata: Metadata = {
  title: "Maintenance Tools | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function MaintenanceToolsPage() {
  await requireSuperAdminOnlyPageUser(
    "/super-admin/monitoring/maintenance-tools",
  );
  const [security, staleSessions, scheduledProducts] = await Promise.all([
    getSecuritySystemSettings(),
    prisma.securitySession.count({
      where: {
        OR: [
          { isRevoked: true },
          { expiresAt: { lt: new Date() } },
        ],
      },
    }),
    prisma.product.count({
      where: {
        moderationStatus: "scheduled",
        scheduledAt: { lte: new Date() },
      },
    }),
  ]);

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Maintenance Tools
          </div>
          <h1>Maintenance Tools</h1>
          <p>Safe operational checks and explicitly approved maintenance actions.</p>
        </div>
        <Wrench aria-hidden="true" size={25} />
      </div>

      <section aria-label="Maintenance status" className="super-admin-records-summary">
        <article className={`super-admin-summary-card${security.maintenanceMode ? " is-pending" : " is-approved"}`}>
          <span><ShieldCheck aria-hidden="true" size={16} /> Maintenance mode</span>
          <strong>{security.maintenanceMode ? "Enabled" : "Disabled"}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span><Clock3 aria-hidden="true" size={16} /> Due scheduled products</span>
          <strong>{scheduledProducts.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span><Cog aria-hidden="true" size={16} /> Revoked/expired sessions</span>
          <strong>{staleSessions.toLocaleString("en-RW")}</strong>
        </article>
      </section>

      <section className="super-admin-panel super-admin-profile-edit-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Approved maintenance actions</h2>
            <p>No destructive purge runs automatically.</p>
          </div>
        </div>
        <MaintenanceToolsActions
          maintenanceEnabled={security.maintenanceMode}
          scheduledPublishConfigured={
            Boolean(process.env.NEXTAUTH_URL) &&
            Boolean(process.env.CRON_SECRET) &&
            (process.env.CRON_SECRET?.length ?? 0) >= 32
          }
        />
      </section>
    </div>
  );
}
