import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Backup History | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function formatBytes(bytes: bigint | null) {
  if (bytes === null) return "—";
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let formatted = value / 1024;
  let unit = 0;
  while (formatted >= 1024 && unit < units.length - 1) {
    formatted /= 1024;
    unit += 1;
  }
  return `${formatted.toFixed(formatted >= 10 ? 0 : 1)} ${units[unit]}`;
}

export default async function BackupHistoryPage() {
  await requireSuperAdminOnlyPageUser(
    "/super-admin/monitoring/backup-history",
  );
  const runs = await prisma.databaseBackupRun.findMany({
    select: {
      id: true,
      startedAt: true,
      provider: true,
      trigger: true,
      status: true,
      sizeBytes: true,
      completedAt: true,
    },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
    take: 100,
  });

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Backup History
          </div>
          <h1>Backup History</h1>
          <p>Recorded external backup attempts and provider outcomes.</p>
        </div>
        <History aria-hidden="true" size={25} />
      </div>

      <section className="super-admin-panel super-admin-records-panel">
        {runs.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Provider</th>
                  <th>Trigger</th>
                  <th>Status</th>
                  <th>Size</th>
                  <th>Completed</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>{dateFormat.format(run.startedAt)}</td>
                    <td>{run.provider}</td>
                    <td>{run.trigger}</td>
                    <td>{run.status}</td>
                    <td>{formatBytes(run.sizeBytes)}</td>
                    <td>{run.completedAt ? dateFormat.format(run.completedAt) : "In progress"}</td>
                    <td>
                      <Link
                        className="super-admin-row-action"
                        href={`/super-admin/monitoring/backup-history/${encodeURIComponent(run.id)}`}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="super-admin-records-empty">
            <History aria-hidden="true" size={24} />
            <strong>No backup runs recorded</strong>
            <span>External backup operations will appear here after execution.</span>
          </div>
        )}
      </section>
    </div>
  );
}
