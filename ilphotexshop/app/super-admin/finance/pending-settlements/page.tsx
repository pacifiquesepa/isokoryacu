import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Clock3, Eye } from "lucide-react";
import { getSuperAdminMerchantEarnings } from "@/lib/data-access/super-admin-finance";
import { resolveAnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export const metadata: Metadata = {
  title: "Pending Settlements | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const numberFormat = new Intl.NumberFormat("en-RW");

export default async function PendingSettlementsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const { range, error } = resolveAnalyticsDateRange(params.from, params.to);
  const merchants = await getSuperAdminMerchantEarnings(range);
  const pending = merchants.filter((merchant) => merchant.available > 0);
  const totalPending = pending.reduce(
    (sum, merchant) => sum + merchant.available,
    0,
  );

  return (
    <div className="super-admin-analytics-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Finance &amp; Settlements / Pending Settlements
          </div>
          <h1>Pending Settlements</h1>
          <p>Estimated unpaid merchant earnings from recorded fulfilled sales.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/finance">
          <ArrowLeft aria-hidden="true" size={16} /> Financial overview
        </Link>
      </div>

      <div className="super-admin-analytics-controls">
        <form
          action="/super-admin/finance/pending-settlements"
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

      <section aria-label="Pending settlement summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card is-pending">
          <span>Merchants awaiting settlement</span>
          <strong>{numberFormat.format(pending.length)}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span>Estimated pending amount</span>
          <strong>{numberFormat.format(totalPending)} RWF</strong>
        </article>
      </section>

      <div className="super-admin-analytics-notice" role="note">
        This report subtracts paid payouts from verified merchant earnings. It does
        not reserve or execute a settlement; use Merchant Payouts to review requests.
      </div>

      <section className="super-admin-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Settlement candidates</h2>
            <p>Merchants with positive estimated unpaid earnings.</p>
          </div>
        </div>
        {pending.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Verified earnings</th>
                  <th>Paid out</th>
                  <th>Pending settlement</th>
                  <th>View</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((merchant) => (
                  <tr key={merchant.id}>
                    <td><strong>{merchant.name}</strong></td>
                    <td>{numberFormat.format(merchant.earnings)} {merchant.currency}</td>
                    <td>{numberFormat.format(merchant.paidOut)} {merchant.currency}</td>
                    <td>{numberFormat.format(merchant.available)} {merchant.currency}</td>
                    <td>
                      <Link
                        aria-label={`View merchant ${merchant.name}`}
                        className="super-admin-view-action"
                        href={`/super-admin/merchants/${encodeURIComponent(merchant.id)}`}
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
            <Clock3 aria-hidden="true" size={24} />
            <strong>No pending settlements</strong>
            <span>No positive unpaid earnings were found in this period.</span>
          </div>
        )}
      </section>
    </div>
  );
}
