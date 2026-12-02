import type { Metadata } from "next";
import Link from "next/link";
import { DatabaseBackup } from "lucide-react";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import DatabaseBackupAction from "@/components/super-admin/database-backup-action";

export const metadata: Metadata = {
  title: "Database Backups | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function DatabaseBackupsPage() {
  await requireSuperAdminOnlyPageUser(
    "/super-admin/monitoring/database-backups",
  );
  const providerUrl = process.env.DATABASE_BACKUP_WEBHOOK_URL;
  const providerConfigured = Boolean(providerUrl);

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Database Backups
          </div>
          <h1>Database Backups</h1>
          <p>External database backup provider status and manual trigger.</p>
        </div>
        <DatabaseBackup aria-hidden="true" size={25} />
      </div>

      <section aria-label="Backup provider status" className="super-admin-records-summary">
        <article className={`super-admin-summary-card${providerConfigured ? " is-approved" : " is-pending"}`}>
          <span>Provider</span>
          <strong>{providerConfigured ? "Configured" : "Not configured"}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span>Execution method</span>
          <strong>External webhook</strong>
        </article>
      </section>

      <section className="super-admin-panel super-admin-profile-edit-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Backup operations</h2>
            <p>Application web process does not run pg_dump directly.</p>
          </div>
        </div>
        {providerConfigured ? (
          <>
          <p className="super-admin-data-note" role="note">
            Configure `DATABASE_BACKUP_WEBHOOK_SECRET` as a shared secret. The
            backup endpoint must return JSON with status, reference and optional sizeBytes.
          </p>
          <DatabaseBackupAction />
          </>
        ) : (
          <p className="super-admin-health-error" role="status">
            Set `DATABASE_BACKUP_WEBHOOK_URL` in deployment environment before
            manual backups can run.
          </p>
        )}
        <div className="super-admin-profile-form-footer">
          <Link
            className="super-admin-view-action"
            href="/super-admin/monitoring/backup-history"
          >
            View backup history
          </Link>
        </div>
      </section>
    </div>
  );
}
