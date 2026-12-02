import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowUpRight, Wallet } from "lucide-react";
import {
  MerchantFinanceMetric,
  MerchantFinanceNavigation,
  MerchantFinanceOrderTable,
} from "@/components/merchant/finance-pages";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import {
  getMerchantFinanceEarnings,
  getMerchantFinanceOrderHistory,
} from "@/lib/data-access/merchant-finance";

export const metadata: Metadata = {
  title: "Earnings Overview | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");

export default function MerchantFinancePage() {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading your finance overview…</div>}>
      <MerchantFinanceOverview />
    </Suspense>
  );
}

async function MerchantFinanceOverview() {
  await requireMerchantWorkspacePermission("finance.view");
  await connection();
  const merchant = await requireMerchantPageUser();
  const [earnings, transactions] = await Promise.all([
    getMerchantFinanceEarnings(merchant),
    getMerchantFinanceOrderHistory(merchant, { limit: 10 }),
  ]);
  const links = [
    { title: "Total earnings", href: "/merchant/finance/total-earnings", value: `${numberFormat.format(earnings.netEarnings)} RWF`, detail: "Net after recorded refunds", tone: "blue" },
    { title: "Pending earnings", href: "/merchant/finance/pending-earnings", value: `${numberFormat.format(earnings.pendingEarnings)} RWF`, detail: "Paid orders awaiting fulfillment", tone: "yellow" },
    { title: "Available balance", href: "/merchant/finance/available-balance", value: `${numberFormat.format(earnings.availableBalance)} RWF`, detail: "Eligible for payout", tone: "green" },
    { title: "Platform commission", href: "/merchant/finance/commission", value: `${numberFormat.format(earnings.platformCommission)} RWF`, detail: "Commission on completed sales", tone: "purple" },
  ] as const;

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Payments &amp; Earnings</div>
          <h1>Earnings Overview</h1>
          <p>Review sales, earnings, commissions, pending amounts, and payouts.</p>
        </div>
        <Link className="merchant-primary-action" href="/merchant/finance/statements">
          Financial statements <ArrowUpRight size={16} />
        </Link>
      </div>

      <section className="merchant-panel">
        <MerchantFinanceNavigation active="overview" />
      </section>

      <section aria-label="Finance summary" className="merchant-metrics">
        <MerchantFinanceMetric
          detail="Completed, payment-verified product sales"
          label="Total sales"
          value={earnings.totalSales}
        />
        <MerchantFinanceMetric
          detail="Merchant portion before refund deductions"
          label="Gross earnings"
          tone="green"
          value={earnings.grossEarnings}
        />
        <MerchantFinanceMetric
          detail="Recorded refunded amounts allocated to your items"
          label="Refund deductions"
          tone="red"
          value={earnings.refundDeductions}
        />
        <MerchantFinanceMetric
          detail="After recorded refunds; no tax withholding is recorded"
          label="Net earnings"
          tone="purple"
          value={earnings.netEarnings}
        />
        <MerchantFinanceMetric
          detail="No tax deduction is currently recorded"
          label="Tax deductions"
          tone="yellow"
          value={0}
        />
        <MerchantFinanceMetric
          detail="Completed payouts for this merchant"
          label="Total paid out"
          tone="blue"
          value={earnings.totalPaidOut}
        />
      </section>

      <div className="merchant-info-banner" role="note">
        <Wallet size={17} />
        Payout eligibility still requires a fulfilled order with verified payment. Open refunds temporarily hold the order from payout eligibility.
      </div>

      <section aria-label="Finance sections" className="merchant-metrics">
        {links.map((link) => (
          <Link
            className={`merchant-metric-card merchant-metric-card-link is-${link.tone}`}
            href={link.href}
            key={link.href}
          >
            <span className="merchant-metric-top">{link.title}</span>
            <strong>{link.value}</strong>
            <small>{link.detail}</small>
          </Link>
        ))}
        <Link className="merchant-metric-card merchant-metric-card-link is-blue" href="/merchant/finance/transactions">
          <span className="merchant-metric-top">Transaction History</span>
          <strong>View transactions</strong>
          <small>Order sales and refund activity for this shop.</small>
        </Link>
        <Link className="merchant-metric-card merchant-metric-card-link is-blue" href="/merchant/finance/payout-requests">
          <span className="merchant-metric-top">Payout Requests</span>
          <strong>Request payout</strong>
          <small>Submit a payout from your available balance.</small>
        </Link>
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div>
            <h2>Recent transaction history</h2>
            <p>Latest order activity containing your shop&apos;s products.</p>
          </div>
          <Link className="merchant-panel-link" href="/merchant/finance/transactions">
            View all <ArrowUpRight size={14} />
          </Link>
        </div>
        <MerchantFinanceOrderTable
          orders={transactions.orders}
          title="Recent transaction history"
        />
        {transactions.total > 0 && (
          <p className="merchant-list-note">
            Showing the latest 10 of {numberFormat.format(transactions.total)} orders.
          </p>
        )}
      </section>
    </div>
  );
}
