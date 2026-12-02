import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import MerchantTableExportActions, {
  type MerchantTableExportRecord,
} from "@/components/merchant/merchant-table-export-actions";
import type {
  MerchantFinanceOrder,
  MerchantPayoutRow,
} from "@/lib/data-access/merchant-finance";

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeZone: "UTC",
});

const financeViews = [
  { key: "overview", label: "Earnings Overview", href: "/merchant/finance" },
  { key: "total-earnings", label: "Total Earnings", href: "/merchant/finance/total-earnings" },
  { key: "pending-earnings", label: "Pending Earnings", href: "/merchant/finance/pending-earnings" },
  { key: "available-balance", label: "Available Balance", href: "/merchant/finance/available-balance" },
  { key: "payout-requests", label: "Payout Requests", href: "/merchant/finance/payout-requests" },
  { key: "payout-history", label: "Payout History", href: "/merchant/finance/payout-history" },
  { key: "transactions", label: "Transaction History", href: "/merchant/finance/transactions" },
  { key: "commission", label: "Platform Commission", href: "/merchant/finance/commission" },
  { key: "statements", label: "Financial Statements", href: "/merchant/finance/statements" },
  { key: "payout-account", label: "Payout Account", href: "/merchant/finance/payout-account" },
] as const;

export function MerchantFinanceNavigation({ active }: { active: string }) {
  return (
    <nav aria-label="Payments and earnings pages" className="merchant-filter-tabs">
      {financeViews.map((view) => (
        <Link
          aria-current={active === view.key ? "page" : undefined}
          className={active === view.key ? "is-active" : ""}
          href={view.href}
          key={view.key}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  );
}

export function MerchantFinanceMetric({
  label,
  value,
  detail,
  tone = "blue",
  unit = "RWF",
}: {
  label: string;
  value: number;
  detail: string;
  tone?: "blue" | "green" | "red" | "yellow" | "purple";
  unit?: string;
}) {
  return (
    <article className={`merchant-metric-card is-${tone}`}>
      <span className="merchant-metric-top">{label}</span>
      <strong>{numberFormat.format(value)}{unit ? ` ${unit}` : ""}</strong>
      <small>{detail}</small>
    </article>
  );
}

export function MerchantFinanceOrderTable({
  orders,
  title = "Transaction history",
}: {
  orders: MerchantFinanceOrder[];
  title?: string;
}) {
  if (!orders.length) {
    return (
      <div className="merchant-empty-state">
        <strong>No transactions in this view</strong>
        <span>Verified order activity for your shop will appear here.</span>
      </div>
    );
  }
  const exportRecords: MerchantTableExportRecord[] = orders.map((order) => ({
    title: `Order #${order.id.slice(-8).toUpperCase()}`,
    fields: [
      { label: "Date", value: dateFormat.format(order.createdAt) },
      {
        label: "Order status",
        value: `${order.status.replaceAll("_", " ")}${order.refundStatus ? ` · ${order.refundStatus} refund` : ""}`,
      },
      { label: "Payment", value: order.paymentStatus },
      { label: "Sales", value: `${numberFormat.format(order.totalSales)} ${order.currency}` },
      { label: "Your earnings", value: `${numberFormat.format(order.grossEarnings)} ${order.currency}` },
      { label: "Commission", value: `${numberFormat.format(order.platformCommission)} ${order.currency}` },
      { label: "Refund", value: `${numberFormat.format(order.refundDeduction)} ${order.currency}` },
      { label: "Net earnings", value: `${numberFormat.format(order.netEarnings)} ${order.currency}` },
      {
        label: "Items",
        value: order.items
          .map(
            (item) =>
              `${item.productName} · qty ${item.quantity} · ${numberFormat.format(item.merchantEarnings)} ${order.currency} earnings · ${numberFormat.format(item.platformCommission)} ${order.currency} commission`,
          )
          .join("\n"),
      },
    ],
  }));
  return (
    <>
      <MerchantTableExportActions records={exportRecords} title={title} />
      <div className="merchant-table-wrap is-polished-table is-finance-table">
        <table className="merchant-table">
          <thead>
            <tr>
              <th scope="col">Date / order</th>
              <th scope="col">Order status</th>
              <th scope="col">Payment</th>
              <th scope="col">Sales</th>
              <th scope="col">Your earnings</th>
              <th scope="col">Commission</th>
              <th scope="col">Refund</th>
              <th scope="col">Net earnings</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>
                  {dateFormat.format(order.createdAt)}
                  <br />
                  <strong>#{order.id.slice(-8).toUpperCase()}</strong>
                </td>
                <td>
                  <span className={`merchant-status is-${order.status}`}>
                    {order.status.replaceAll("_", " ")}
                  </span>
                  {order.refundStatus && (
                    <small> · {order.refundStatus} refund</small>
                  )}
                </td>
                <td>{order.paymentStatus === "verified" ? "Verified" : "Pending"}</td>
                <td>{numberFormat.format(order.totalSales)} {order.currency}</td>
                <td>{numberFormat.format(order.grossEarnings)} {order.currency}</td>
                <td>{numberFormat.format(order.platformCommission)} {order.currency}</td>
                <td>{numberFormat.format(order.refundDeduction)} {order.currency}</td>
                <td>{numberFormat.format(order.netEarnings)} {order.currency}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function MerchantPayoutTable({
  payouts,
  title = "Payout history",
}: {
  payouts: MerchantPayoutRow[];
  title?: string;
}) {
  if (!payouts.length) {
    return (
      <div className="merchant-empty-state">
        <strong>No payout records</strong>
        <span>Payout requests and their processing results will appear here.</span>
      </div>
    );
  }
  const exportRecords: MerchantTableExportRecord[] = payouts.map((payout) => ({
    title: `Payout ${payout.id.slice(-8).toUpperCase()}`,
    fields: [
      { label: "Requested", value: dateFormat.format(payout.requestedAt) },
      { label: "Amount", value: `${numberFormat.format(payout.amount)} ${payout.currency}` },
      { label: "Destination name", value: payout.destinationName },
      { label: "Destination", value: `${payout.destinationProvider} · ${payout.destinationNumber}` },
      { label: "Status", value: payout.status },
      { label: "Processed", value: payout.processedAt ? dateFormat.format(payout.processedAt) : "—" },
      { label: "Transaction reference", value: payout.transactionReference ?? "—" },
      { label: "Review note", value: payout.reviewNote ?? "—" },
    ],
  }));
  return (
    <>
      <MerchantTableExportActions records={exportRecords} title={title} />
      <div className="merchant-table-wrap is-polished-table is-finance-table">
        <table className="merchant-table">
          <thead>
            <tr>
              <th scope="col">Requested</th>
              <th scope="col">Amount</th>
              <th scope="col">Destination</th>
              <th scope="col">Status</th>
              <th scope="col">Processed</th>
              <th scope="col">Reference / note</th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((payout) => (
              <tr key={payout.id}>
                <td>{dateFormat.format(payout.requestedAt)}</td>
                <td>{numberFormat.format(payout.amount)} {payout.currency}</td>
                <td>{payout.destinationProvider} · {payout.destinationNumber}</td>
                <td>
                  <span className={`merchant-status is-${payout.status}`}>
                    {payout.status}
                  </span>
                </td>
                <td>{payout.processedAt ? dateFormat.format(payout.processedAt) : "—"}</td>
                <td>{payout.transactionReference ?? payout.reviewNote ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function MerchantPayoutAccountDetails({
  profile,
}: {
  profile: {
    accountName: string;
    bankBranch: string | null;
    currency: string;
    isVerified: boolean;
    destinations: { type: "bank" | "mobile_money"; provider: string; maskedNumber: string }[];
  } | null;
}) {
  return (
    <section className="merchant-panel merchant-dashboard-section">
      <div className="merchant-panel-heading">
        <div>
          <h2>Registered payout account</h2>
          <p>Account details are masked. Changes require admin verification.</p>
        </div>
        {profile && (
          <span className={`merchant-status ${profile.isVerified ? "is-fulfilled" : "is-pending"}`}>
            {profile.isVerified ? "Verified" : "Not verified"}
          </span>
        )}
      </div>
      {profile ? (
        <div className="merchant-finance-account-list">
          <div>
            <span>Account holder</span>
            <strong>{profile.accountName}</strong>
          </div>
          <div>
            <span>Currency</span>
            <strong>{profile.currency}</strong>
          </div>
          {profile.bankBranch && (
            <div>
              <span>Bank branch</span>
              <strong>{profile.bankBranch}</strong>
            </div>
          )}
          {profile.destinations.map((destination) => (
            <div key={destination.type}>
              <span>{destination.type === "bank" ? "Bank" : "Mobile money"}</span>
              <strong>{destination.provider} · {destination.maskedNumber}</strong>
            </div>
          ))}
        </div>
      ) : (
        <div className="merchant-empty-state">
          <strong>No payout account on file</strong>
          <span>Submit bank or mobile money details for admin verification.</span>
        </div>
      )}
    </section>
  );
}

export function MerchantFinancePagination({
  page,
  pageCount,
  href,
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Finance pages" className="merchant-filter-tabs">
      {page > 1 ? (
        <Link href={href(page - 1)}><ArrowLeft size={15} /> Previous</Link>
      ) : (
        <span>Previous</span>
      )}
      <span>Page {page} of {pageCount}</span>
      {page < pageCount ? (
        <Link href={href(page + 1)}>Next <ArrowRight size={15} /></Link>
      ) : (
        <span>Next</span>
      )}
    </nav>
  );
}
