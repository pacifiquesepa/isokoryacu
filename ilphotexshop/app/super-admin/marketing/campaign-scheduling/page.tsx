import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Eye } from "lucide-react";
import { getCampaigns } from "@/lib/data-access/super-admin-marketing";
export const metadata: Metadata = { title: "Campaign Scheduling | ILPhotoX Shop", robots: { index: false, follow: false } };
const dateFormat = new Intl.DateTimeFormat("en-RW", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
export default async function CampaignSchedulingPage() {
  const data = await getCampaigns("", 1);
  const now = new Date();
  const scheduled = data.rows.filter((row) => row.status === "scheduled");
  const active = data.rows.filter(
    (row) =>
      row.status === "active" &&
      row.startsAt <= now &&
      row.endsAt >= now,
  );
  const ended = data.rows.filter(
    (row) => row.status === "ended" || row.endsAt < now,
  );
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Marketing &amp; Promotions / Campaign Scheduling
          </div>
          <h1>Campaign Scheduling</h1>
          <p>Review campaign start and end times from recorded data.</p>
        </div>
        <CalendarClock size={25} />
      </div>
      <section aria-label="Campaign scheduling summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card is-pending">
          <span>Scheduled</span>
          <strong>{scheduled.length.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card is-approved">
          <span>Active now</span>
          <strong>{active.length.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span>Ended</span>
          <strong>{ended.length.toLocaleString("en-RW")}</strong>
        </article>
      </section>
      <section className="super-admin-panel super-admin-records-panel">
        <div className="super-admin-records-toolbar">
          <div>
            <h2>Campaign schedule</h2>
            <p>{data.total.toLocaleString("en-RW")} platform campaigns</p>
          </div>
        </div>
        {data.rows.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Kind</th>
                  <th>Starts</th>
                  <th>Ends</th>
                  <th>Recorded status</th>
                  <th>Time state</th>
                  <th>View</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.name}</strong></td>
                    <td>{row.kind}</td>
                    <td>{dateFormat.format(row.startsAt)}</td>
                    <td>{dateFormat.format(row.endsAt)}</td>
                    <td>{row.status}</td>
                    <td>
                      {row.endsAt < now
                        ? "Ended"
                        : row.startsAt > now
                          ? "Upcoming"
                          : "Active"}
                    </td>
                    <td>
                      <Link
                        aria-label={`View campaign schedule for ${row.name}`}
                        className="super-admin-view-action"
                        href={`/super-admin/marketing/records/campaign/${encodeURIComponent(row.id)}`}
                      >
                        <Eye aria-hidden="true" size={15} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="super-admin-records-empty">
            <CalendarClock size={26} />
            <strong>No campaigns scheduled</strong>
            <span>Create campaigns in Discount Campaigns.</span>
          </div>
        )}
      </section>
    </div>
  );
}
