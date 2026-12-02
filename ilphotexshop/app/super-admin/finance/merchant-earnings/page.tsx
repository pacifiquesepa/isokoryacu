import type { Metadata } from "next";
import { ArrowLeft, Eye, WalletCards } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getSuperAdminMerchantEarnings } from "@/lib/data-access/super-admin-finance";
import { resolveAnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export const metadata: Metadata = {
  title: "Merchant Earnings | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const numberFormat = new Intl.NumberFormat("en-RW");

export default async function MerchantEarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const { range, error } = resolveAnalyticsDateRange(params.from, params.to);
  const merchants = await getSuperAdminMerchantEarnings(range);
  const totalEarnings = merchants.reduce((sum, merchant) => sum + merchant.earnings, 0);
  const totalPaid = merchants.reduce((sum, merchant) => sum + merchant.paidOut, 0);
  const totalAvailable = merchants.reduce((sum, merchant) => sum + merchant.available, 0);

  return (
    <div className="super-admin-analytics-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Finance &amp; Settlements / Merchant Earnings
          </div>
          <h1>Merchant Earnings</h1>
          <p>Recorded earnings and paid payouts for verified fulfilled sales.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/finance">
          <ArrowLeft aria-hidden="true" size={16} /> Financial overview
        </Link>
      </div>

      <div className="super-admin-analytics-controls">
        <form
          action="/super-admin/finance/merchant-earnings"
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

      <div className="super-admin-analytics-notice" role="note">
        Paid payouts are counted for the payout request period. Available amounts are
        a display estimate and are not a settlement reservation balance.
      </div>

      <section aria-label="Merchant earnings summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card is-approved">
          <span>Verified merchant earnings</span>
          <strong>{numberFormat.format(totalEarnings)} RWF</strong>
        </article>
        <article className="super-admin-summary-card">
          <span>Paid out in period</span>
          <strong>{numberFormat.format(totalPaid)} RWF</strong>
        </article>
        <article className="super-admin-summary-card is-pending">
          <span>Estimated available</span>
          <strong>{numberFormat.format(totalAvailable)} RWF</strong>
        </article>
      </section>

      <section className="super-admin-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Merchant earnings ledger</h2>
            <p>Real order-item earnings and recorded paid payout totals.</p>
          </div>
        </div>
        {merchants.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Merchant earnings</th>
                  <th>Platform commission</th>
                  <th>Paid out</th>
                  <th>Estimated available</th>
                  <th>View</th>
                </tr>
              </thead>
              <tbody>
                {merchants.map((merchant) => (
                  <tr key={merchant.id}>
                    <td><strong>{merchant.name}</strong></td>
                    <td>{numberFormat.format(merchant.earnings)} {merchant.currency}</td>
                    <td>{numberFormat.format(merchant.commission)} {merchant.currency}</td>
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
            <WalletCards aria-hidden="true" size={24} />
            <strong>No verified earnings</strong>
            <span>Fulfilled and payment-verified order items will appear here.</span>
          </div>
        )}
      </section>
    </div>
  );
}
