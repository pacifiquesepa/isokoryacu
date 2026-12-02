import type { Metadata } from "next";
import { Cog, Clock3, CircleAlert, CheckCircle2 } from "lucide-react";
import { requireSuperAdminOnlyPageUser } from "@/lib/authorization";
import { getOrderNotificationOutboxStatus } from "@/lib/notifications/order-notification-delivery";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Background Jobs | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function BackgroundJobsPage() {
  await requireSuperAdminOnlyPageUser("/super-admin/monitoring/background-jobs");
  const now = new Date();
  const [notifications, scheduledProducts] = await Promise.all([
    getOrderNotificationOutboxStatus(),
    prisma.product.count({
      where: { moderationStatus: "scheduled" },
    }),
  ]);

  const jobs = [
    {
      label: "Email delivery (Vercel Queues)",
      status:
        notifications.processing > 0
          ? "Processing"
          : notifications.pending > 0
            ? "Pending"
          : "Idle",
      pending: notifications.pending,
      processing: notifications.processing,
      failed: notifications.failed,
      unavailable: notifications.unavailable,
      sent: notifications.sent,
      href: "/super-admin/communication/notifications",
      viewLabel: "View notifications",
    },
    {
      label: "Scheduled publishing",
      status: scheduledProducts > 0 ? "Scheduled" : "Idle",
      pending: scheduledProducts,
      processing: 0,
      failed: 0,
      unavailable: 0,
      sent: 0,
      href: "/super-admin/products/scheduled-products",
      viewLabel: "View scheduled products",
    },
  ];

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Background Jobs
          </div>
          <h1>Background Jobs</h1>
          <p>PostgreSQL email outbox and scheduled-product publication status.</p>
        </div>
        <Cog aria-hidden="true" size={25} />
      </div>

      <section aria-label="Background job summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card">
          <span><Clock3 aria-hidden="true" size={16} /> Pending notifications</span>
          <strong>{notifications.pending.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span><Cog aria-hidden="true" size={16} /> Processing</span>
          <strong>{notifications.processing.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card is-rejected">
          <span><CircleAlert aria-hidden="true" size={16} /> Failed / unavailable</span>
          <strong>{(notifications.failed + notifications.unavailable).toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card is-approved">
          <span><CheckCircle2 aria-hidden="true" size={16} /> Sent</span>
          <strong>{notifications.sent.toLocaleString("en-RW")}</strong>
        </article>
      </section>

      <section className="super-admin-panel super-admin-records-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Delivery and publication jobs</h2>
            <p>Snapshot checked {dateFormat.format(now)} UTC</p>
          </div>
        </div>
        <div className="super-admin-records-table-wrap">
          <table className="super-admin-records-table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Status</th>
                <th>Pending</th>
                <th>Processing</th>
                <th>Failed</th>
                <th>Unavailable</th>
                <th>Sent</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.label}>
                  <td><strong>{job.label}</strong></td>
                  <td>{job.status}</td>
                  <td>{job.pending.toLocaleString("en-RW")}</td>
                  <td>{job.processing.toLocaleString("en-RW")}</td>
                  <td>{job.failed.toLocaleString("en-RW")}</td>
                  <td>{job.unavailable.toLocaleString("en-RW")}</td>
                  <td>{job.sent.toLocaleString("en-RW")}</td>
                  <td>
                    <a className="super-admin-row-action" href={job.href}>
                      {job.viewLabel}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="super-admin-data-note" role="note">
          PostgreSQL is the durable email outbox; the displayed counts are not
          Vercel Queue depth. Scheduled publishing uses a separate always-on
          worker that polls once per minute, with a daily Vercel Cron recovery.
          This is a point-in-time summary, not saved job-run history.
        </p>
      </section>
    </div>
  );
}
