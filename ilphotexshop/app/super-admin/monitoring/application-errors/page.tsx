import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Application Errors | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function ApplicationErrorsPage() {
  await requireSuperAdminOnlyPageUser(
    "/super-admin/monitoring/application-errors",
  );
  const [rows, total, errorCount, warningCount] = await Promise.all([
    prisma.applicationErrorLog.findMany({
      select: {
        id: true,
        createdAt: true,
        level: true,
        source: true,
        message: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    prisma.applicationErrorLog.count(),
    prisma.applicationErrorLog.count({ where: { level: "error" } }),
    prisma.applicationErrorLog.count({ where: { level: "warning" } }),
  ]);

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Application Errors
          </div>
          <h1>Application Errors</h1>
          <p>Persistent application errors captured by server-side helpers.</p>
        </div>
        <TriangleAlert aria-hidden="true" size={25} />
      </div>

      <section aria-label="Application error summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card">
          <span>Total records</span>
          <strong>{total.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card is-rejected">
          <span>Error level</span>
          <strong>{errorCount.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card is-pending">
          <span>Warning level</span>
          <strong>{warningCount.toLocaleString("en-RW")}</strong>
        </article>
      </section>

      <section className="super-admin-panel super-admin-records-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Latest application errors</h2>
            <p>Most recent 100 persistent records</p>
          </div>
        </div>
        {rows.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Level</th>
                  <th>Source</th>
                  <th>Message</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{dateFormat.format(row.createdAt)}</td>
                    <td>{row.level}</td>
                    <td>{row.source}</td>
                    <td>{row.message}</td>
                    <td>
                      <Link
                        className="super-admin-row-action"
                        href={`/super-admin/monitoring/application-errors/${encodeURIComponent(row.id)}`}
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
            <TriangleAlert aria-hidden="true" size={24} />
            <strong>No persistent errors recorded</strong>
            <span>New server errors captured by the application logger will appear here.</span>
          </div>
        )}
      </section>
    </div>
  );
}
