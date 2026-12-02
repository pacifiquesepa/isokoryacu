import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Eye, Percent } from "lucide-react";
import { getSuperAdminPlatformCommissions } from "@/lib/data-access/super-admin-finance";
import { resolveAnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export const metadata: Metadata = {
  title: "Platform Commissions | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function PlatformCommissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const { range, error } = resolveAnalyticsDateRange(params.from, params.to);
  const report = await getSuperAdminPlatformCommissions(range);
  const totalCommission = report.totalsByCurrency.reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );

  return (
    <div className="super-admin-analytics-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Finance &amp; Settlements / Platform Commissions
          </div>
          <h1>Platform Commissions</h1>
          <p>Commission captured on fulfilled, payment-verified orders.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/finance">
          <ArrowLeft aria-hidden="true" size={16} /> Financial overview
        </Link>
      </div>

      <div className="super-admin-analytics-controls">
        <form
          action="/super-admin/finance/platform-commissions"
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

      <section aria-label="Platform commission summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card is-approved">
          <span>Total commission entries</span>
          <strong>{numberFormat.format(report.items.length)}</strong>
        </article>
        {report.totalsByCurrency.map((entry) => (
          <article className="super-admin-summary-card" key={entry.currency}>
            <span>Commission · {entry.currency}</span>
            <strong>{numberFormat.format(entry.amount)}</strong>
          </article>
        ))}
        <article className="super-admin-summary-card">
          <span>Commission entries · RWF base</span>
          <strong>{numberFormat.format(totalCommission)} RWF</strong>
        </article>
      </section>

      <section className="super-admin-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Commission by merchant</h2>
            <p>Fulfilled and verified order items in the selected period.</p>
          </div>
        </div>
        {report.merchants.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Order item sales</th>
                  <th>Platform commission</th>
                  <th>Commission entries</th>
                </tr>
              </thead>
              <tbody>
                {report.merchants.map((merchant) => (
                  <tr key={merchant.id}>
                    <td><strong>{merchant.name}</strong></td>
                    <td>{numberFormat.format(merchant.sales)}</td>
                    <td>{numberFormat.format(merchant.commission)}</td>
                    <td>{numberFormat.format(merchant.items)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="super-admin-records-empty">
            <Percent aria-hidden="true" size={24} />
            <strong>No captured commissions</strong>
            <span>Verified, fulfilled order items will appear here.</span>
          </div>
        )}
      </section>

      {report.items.length > 0 && (
        <section className="super-admin-panel">
          <div className="super-admin-panel-heading">
            <div>
              <h2>Commission transactions</h2>
              <p>Latest 1000 qualifying order items.</p>
            </div>
          </div>
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Merchant</th>
                  <th>Date</th>
                  <th>Sales</th>
                  <th>Commission</th>
                  <th>View</th>
                </tr>
              </thead>
              <tbody>
                {report.items.slice(0, 100).map((item) => (
                  <tr key={`${item.orderId}-${item.merchantName}-${item.commission}`}>
                    <td><strong>#{item.orderId.slice(-8).toUpperCase()}</strong></td>
                    <td>{item.merchantName}</td>
                    <td>{dateFormat.format(item.orderDate)}</td>
                    <td>{numberFormat.format(item.sales)} {item.currency}</td>
                    <td>{numberFormat.format(item.commission)} {item.currency}</td>
                    <td>
                      <Link
                        aria-label={`View order ${item.orderId}`}
                        className="super-admin-view-action"
                        href={`/super-admin/records/orders/${encodeURIComponent(item.orderId)}`}
                      >
                        <Eye aria-hidden="true" size={15} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
