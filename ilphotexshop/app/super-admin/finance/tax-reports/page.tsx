import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Eye, ReceiptText } from "lucide-react";
import SuperAdminAnalyticsReportExports from "@/components/super-admin/analytics-report-exports";
import type { SuperAdminAnalyticsReport } from "@/lib/data-access/super-admin-analytics";
import { getSuperAdminTaxReport } from "@/lib/data-access/super-admin-finance";
import { resolveAnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export const metadata: Metadata = {
  title: "Tax Reports | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function TaxReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const { range, error } = resolveAnalyticsDateRange(params.from, params.to);
  const report = await getSuperAdminTaxReport(range);
  const rangeLabel = `${dateFormat.format(range.start)} – ${dateFormat.format(
    new Date(range.endExclusive.getTime() - 1),
  )}`;
  const exportReport: SuperAdminAnalyticsReport = {
    title: "Captured Tax Report",
    description: `Tax amounts recorded on orders for ${rangeLabel}.`,
    notice:
      "Tax totals are grouped by currency and cover all matching orders. Order details are limited to the most recent 1,000 rows.",
    rangeLabel,
    dateRange: {
      from: range.from,
      to: range.to,
      max: range.max,
    },
    metrics: [
      {
        label: "Orders with captured tax",
        value: report.totalOrders,
        detail: "All matching orders in the selected period",
        tone: "blue",
        href: "/super-admin/finance/tax-reports",
      },
      ...report.totals.map((entry) => ({
        label: `Captured tax · ${entry.currency}`,
        value: entry.taxAmount,
        detail: `${numberFormat.format(entry.orders)} orders · ${numberFormat.format(entry.taxableSubtotal)} taxable subtotal`,
        tone: "green" as const,
        href: "/super-admin/finance/tax-reports",
      })),
    ],
    columns: ["Order", "Date · status", "Tax rate · subtotal", "Tax captured"],
    rows: report.rows.map((order) => ({
      id: order.id,
      label: `#${order.id.slice(-8).toUpperCase()}`,
      detail: `${dateFormat.format(order.createdAt)} · ${order.status}`,
      indicator: `${(order.taxRateBasisPoints / 100).toFixed(2)}% · ${numberFormat.format(order.subtotal)} ${order.currency}`,
      metric: `${numberFormat.format(order.taxAmount)} ${order.currency}`,
      href: `/super-admin/records/orders/${encodeURIComponent(order.id)}`,
    })),
  };

  return (
    <div className="super-admin-analytics-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Finance &amp; Settlements / Tax Reports
          </div>
          <h1>Tax Reports</h1>
          <p>Captured tax amounts stored on marketplace orders.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/finance">
          <ArrowLeft aria-hidden="true" size={16} /> Financial overview
        </Link>
      </div>

      <div className="super-admin-analytics-controls">
        <form
          action="/super-admin/finance/tax-reports"
          className="super-admin-analytics-date-filter"
          method="get"
        >
          <label>
            From
            <input defaultValue={range.from} max={range.max} name="from" required type="date" />
          </label>
          <label>
            To
            <input defaultValue={range.to} max={range.max} name="to" required type="date" />
          </label>
          <button type="submit">Apply</button>
        </form>
      </div>

      {error && (
        <p className="super-admin-analytics-range-error" role="alert">
          {error} Showing the default 30-day period.
        </p>
      )}

      <section aria-label="Tax summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card">
          <span>Orders with captured tax</span>
          <strong>{numberFormat.format(report.totalOrders)}</strong>
        </article>
        {report.totals.map((entry) => (
          <article className="super-admin-summary-card is-approved" key={entry.currency}>
            <span>Captured tax · {entry.currency} · {numberFormat.format(entry.orders)} orders</span>
            <strong>{numberFormat.format(entry.taxAmount)}</strong>
          </article>
        ))}
      </section>

      <div className="super-admin-records-toolbar">
        <p className="super-admin-data-note" role="note">
          Totals cover all matching orders and are grouped by currency. Details show up to the most recent 1,000 orders.
        </p>
        <SuperAdminAnalyticsReportExports report={exportReport} />
      </div>

      <section className="super-admin-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Captured tax orders</h2>
            <p>
              Showing {numberFormat.format(report.rows.length)} of{" "}
              {numberFormat.format(report.totalOrders)} orders with captured tax.
            </p>
          </div>
        </div>
        {report.rows.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Tax rate</th>
                  <th>Subtotal</th>
                  <th>Tax captured</th>
                  <th>View</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((order) => (
                  <tr key={order.id}>
                    <td><strong>#{order.id.slice(-8).toUpperCase()}</strong></td>
                    <td>{dateFormat.format(order.createdAt)}</td>
                    <td>{order.status}</td>
                    <td>{(order.taxRateBasisPoints / 100).toFixed(2)}%</td>
                    <td>{numberFormat.format(order.subtotal)} {order.currency}</td>
                    <td>{numberFormat.format(order.taxAmount)} {order.currency}</td>
                    <td>
                      <Link
                        aria-label={`View order ${order.id}`}
                        className="super-admin-view-action"
                        href={`/super-admin/records/orders/${encodeURIComponent(order.id)}`}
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
            <ReceiptText aria-hidden="true" size={24} />
            <strong>No captured tax</strong>
            <span>Orders with tax amounts will appear here.</span>
          </div>
        )}
      </section>
    </div>
  );
}
