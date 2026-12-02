import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import SuperAdminAnalyticsReportExports from "@/components/super-admin/analytics-report-exports";
import type { SuperAdminAnalyticsReport } from "@/lib/data-access/super-admin-analytics";
import { getSecurityReport } from "@/lib/data-access/super-admin-security";
import { resolveAnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export default function SecurityReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading security report…</div>}>
      <SecurityReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SecurityReportsContent({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const resolvedRange = resolveAnalyticsDateRange(params.from, params.to);
  const dateRange = resolvedRange.range;
  const dateRangeError = resolvedRange.error;
  const report = await getSecurityReport(dateRange);
  const rangeLabel = `${dateFormat.format(report.since)} – ${dateFormat.format(report.until)}`;
  const stats = [
    ["Login events", report.total],
    ["Successful sign-ins", report.success],
    ["Failed sign-ins", report.failed],
    ["Blocked sign-ins", report.blocked],
    ["Open / investigating alerts", report.openAlerts],
    ["Active sessions", report.activeSessions],
    ["Accounts with 2FA", report.twoFactorEnabled],
    ["Active accounts", report.totalUsers],
  ] as const;
  const exportReport: SuperAdminAnalyticsReport = {
    title: "Security Report",
    description: `Authentication activity and current security posture for ${rangeLabel}.`,
    notice:
      "Sign-in counts use the selected date range. Alerts, sessions, 2FA, and active-account counts are current snapshots. Individual sign-in and alert records are not included.",
    rangeLabel,
    dateRange: {
      from: dateRange.from,
      to: dateRange.to,
      max: dateRange.max,
    },
    metrics: [
      {
        label: "Login events",
        value: report.total,
        detail: "Authentication events in the selected date range",
        tone: "blue",
        href: "/super-admin/security/login-history",
      },
      {
        label: "Successful sign-ins",
        value: report.success,
        detail: "Successful authentication events in the selected date range",
        tone: "green",
        href: "/super-admin/security/login-history",
      },
      {
        label: "Failed sign-ins",
        value: report.failed,
        detail: "Failed authentication events in the selected date range",
        tone: "yellow",
        href: "/super-admin/security/login-history",
      },
      {
        label: "Blocked sign-ins",
        value: report.blocked,
        detail: "Blocked authentication events in the selected date range",
        tone: "red",
        href: "/super-admin/security/login-history",
      },
      {
        label: "Open / investigating alerts",
        value: report.openAlerts,
        detail: "Current count; not limited by the selected date range",
        tone: "yellow",
        href: "/super-admin/security/security-alerts",
      },
      {
        label: "Active sessions",
        value: report.activeSessions,
        detail: "Current unrevoked, unexpired sessions",
        tone: "blue",
        href: "/super-admin/security/active-sessions",
      },
      {
        label: "Accounts with 2FA",
        value: report.twoFactorEnabled,
        detail: "Current account count",
        tone: "green",
        href: "/super-admin/security/two-factor-authentication",
      },
      {
        label: "Active accounts",
        value: report.totalUsers,
        detail: "Current account count",
        tone: "blue",
        href: "/super-admin/users/all-users",
      },
    ],
    columns: ["Metric", "Description", "Period", "Value"],
    rows: [],
  };
  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / Security &amp; Audit / Reports</div>
          <h1>Security Reports</h1>
          <p>Operational counts from persisted authentication, alert, session, and account data.</p>
        </div>
        <div className="super-admin-records-toolbar">
          <SuperAdminAnalyticsReportExports report={exportReport} />
          <Link className="super-admin-back-action" href="/super-admin/security">All audit logs</Link>
        </div>
      </div>
      <div className="super-admin-data-note" role="note">
        Sign-in counts cover {rangeLabel}. They are event counts, not unique users or a threat score.
      </div>
      <form
        action="/super-admin/security/security-reports"
        className="super-admin-analytics-date-filter"
        method="get"
      >
        <label>
          From
          <input
            defaultValue={dateRange.from}
            max={dateRange.max}
            name="from"
            required
            type="date"
          />
        </label>
        <label>
          To
          <input
            defaultValue={dateRange.to}
            max={dateRange.max}
            name="to"
            required
            type="date"
          />
        </label>
        <button type="submit">Apply</button>
      </form>
      {dateRangeError && (
        <p className="super-admin-analytics-range-error" role="alert">
          {dateRangeError} Showing the default 30-day period.
        </p>
      )}
      <section aria-label="Security report metrics" className="super-admin-records-summary">
        {stats.map(([label, value]) => (
          <article className="super-admin-summary-card" key={label}>
            <span>{label}</span>
            <strong>{numberFormat.format(value)}</strong>
          </article>
        ))}
      </section>
    </div>
  );
}
