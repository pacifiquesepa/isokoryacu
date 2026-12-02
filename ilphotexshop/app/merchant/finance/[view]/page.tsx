import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { MerchantPayoutStatus } from "@prisma/client";
import MerchantFinanceActions from "@/components/merchant/finance-actions";
import {
  MerchantFinanceMetric,
  MerchantFinanceNavigation,
  MerchantFinanceOrderTable,
  MerchantFinancePagination,
  MerchantPayoutAccountDetails,
  MerchantPayoutTable,
} from "@/components/merchant/finance-pages";
import {
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import {
  getMerchantFinanceData,
  getMerchantFinanceEarnings,
  getMerchantFinanceOrderHistory,
  getMerchantPayoutHistory,
} from "@/lib/data-access/merchant-finance";
import { merchantFinancialStatementQuerySchema } from "@/lib/validation/merchant-finance";

export const metadata: Metadata = {
  title: "Payments & Earnings | Merchant portal",
};

const viewDetails = {
  "total-earnings": {
    title: "Total Earnings",
    description: "Completed, payment-verified sales and your earnings after recorded refunds.",
  },
  "pending-earnings": {
    title: "Pending Earnings",
    description: "Paid order earnings waiting for fulfillment before payout eligibility.",
  },
  "available-balance": {
    title: "Available Balance",
    description: "Eligible earnings remaining after paid and requested payouts.",
  },
  "payout-requests": {
    title: "Payout Requests",
    description: "Review pending requests or submit a payout from your available balance.",
  },
  "payout-history": {
    title: "Payout History",
    description: "Track requested, paid, and rejected payouts, including processing references.",
  },
  transactions: {
    title: "Transaction History",
    description: "Order-level sales, commission, payment, and refund activity for your shop.",
  },
  commission: {
    title: "Platform Commission",
    description: "Commission captured on fulfilled, payment-verified sales.",
  },
  statements: {
    title: "Financial Statements",
    description: "Review and export a dated statement of your shop's financial activity.",
  },
  "payout-account": {
    title: "Payout Account",
    description: "View masked bank or mobile money details and submit verified account changes.",
  },
} as const;

type FinanceView = keyof typeof viewDetails;

function isFinanceView(view: string): view is FinanceView {
  return Object.prototype.hasOwnProperty.call(viewDetails, view);
}

export default function MerchantFinanceSubpage({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: Promise<{ page?: string; from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading finance details…</div>}>
      <MerchantFinanceSubpageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantFinanceSubpageContent({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: Promise<{ page?: string; from?: string; to?: string }>;
}) {
  const { view: viewParam } = await params;
  if (!isFinanceView(viewParam)) notFound();
  const view = viewParam;
  await connection();
  const [{ page: pageParam, from, to }, actor] = await Promise.all([
    searchParams,
    requireMerchantWorkspacePermission("finance.view"),
  ]);
  const [merchant, permissions] = await Promise.all([
    requireMerchantPageUser(),
    getMerchantWorkspacePermissions(actor.id),
  ]);
  const canManage = Boolean(
    permissions?.isOwner || permissions?.permissions.includes("finance.manage"),
  );
  const isShopOwner = Boolean(permissions?.isOwner);
  const pageNumber = Number(pageParam);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const details = viewDetails[view];

  if (view === "total-earnings") {
    const earnings = await getMerchantFinanceEarnings(merchant);
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        <section className="merchant-metrics">
          <MerchantFinanceMetric detail="Paid, fulfilled product orders" label="Total product sales" value={earnings.totalSales} />
          <MerchantFinanceMetric detail="Merchant portion before refunds" label="Gross earnings" tone="green" value={earnings.grossEarnings} />
          <MerchantFinanceMetric detail="Recorded refund deductions" label="Refunds" tone="red" value={earnings.refundDeductions} />
          <MerchantFinanceMetric detail="No tax withholding is recorded" label="Net earnings" tone="purple" value={earnings.netEarnings} />
        </section>
        <div className="merchant-info-banner" role="note">
          Earnings use the product prices captured on the order. Platform commission is calculated separately; delivery charges and tax withholding are not included in merchant earnings.
        </div>
      </FinancePageLayout>
    );
  }

  if (view === "pending-earnings") {
    const [earnings, pending] = await Promise.all([
      getMerchantFinanceEarnings(merchant),
      getMerchantFinanceOrderHistory(merchant, { page, pendingOnly: true }),
    ]);
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        <section className="merchant-metrics">
          <MerchantFinanceMetric detail="Verified payment; fulfillment not complete" label="Pending earnings" tone="yellow" value={earnings.pendingEarnings} />
          <MerchantFinanceMetric detail="Orders currently awaiting fulfillment" label="Pending orders" tone="blue" unit="orders" value={pending.total} />
        </section>
        <section className="merchant-panel merchant-dashboard-section">
          <MerchantFinanceOrderTable
            orders={pending.orders}
            title="Pending earnings orders"
          />
          <MerchantFinancePagination
            href={(nextPage) => `/merchant/finance/pending-earnings?page=${nextPage}`}
            page={pending.page}
            pageCount={pending.pageCount}
          />
        </section>
      </FinancePageLayout>
    );
  }

  if (view === "available-balance") {
    const earnings = await getMerchantFinanceEarnings(merchant);
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        <section className="merchant-metrics">
          <MerchantFinanceMetric detail="Fulfilled and payment-verified sales" label="Eligible earnings" value={earnings.eligibleEarnings} />
          <MerchantFinanceMetric detail="Payout requests awaiting processing" label="Reserved" tone="yellow" value={earnings.reservedPayouts} />
          <MerchantFinanceMetric detail="Completed payouts" label="Total paid out" tone="purple" value={earnings.totalPaidOut} />
          <MerchantFinanceMetric detail="Eligible earnings minus paid and reserved payouts" label="Available to request" tone="green" value={earnings.availableBalance} />
        </section>
        <div className="merchant-info-banner" role="note">
          Refund requests and approved or completed refunds place the related order on hold for payout eligibility.
        </div>
        <Link className="merchant-primary-action" href="/merchant/finance/payout-requests">
          Payout requests <ArrowUpRight size={15} />
        </Link>
      </FinancePageLayout>
    );
  }

  if (view === "payout-requests") {
    const [finance, payouts] = await Promise.all([
      getMerchantFinanceData(merchant),
      getMerchantPayoutHistory(merchant, {
        page,
        status: MerchantPayoutStatus.requested,
      }),
    ]);
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        {canManage ? (
          <MerchantFinanceActions
            availableBalance={finance.balance.available}
            destinations={finance.profile?.destinations ?? []}
            hasPendingChange={Boolean(finance.pendingChange)}
            isVerified={Boolean(finance.profile?.isVerified)}
            mode="payout"
          />
        ) : (
          <div className="merchant-info-banner" role="note">
            You can review payout requests, but your role does not allow submitting new requests.
          </div>
        )}
        <section className="merchant-panel merchant-dashboard-section">
          <div className="merchant-panel-heading">
            <div><h2>Requests awaiting processing</h2><p>{payouts.total} pending payout request{payouts.total === 1 ? "" : "s"}.</p></div>
          </div>
          <MerchantPayoutTable
            payouts={payouts.payouts}
            title="Pending payout requests"
          />
          <MerchantFinancePagination
            href={(nextPage) => `/merchant/finance/payout-requests?page=${nextPage}`}
            page={payouts.page}
            pageCount={payouts.pageCount}
          />
        </section>
      </FinancePageLayout>
    );
  }

  if (view === "payout-history") {
    const payouts = await getMerchantPayoutHistory(merchant, { page });
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        <section className="merchant-panel merchant-dashboard-section">
          <div className="merchant-panel-heading">
            <div><h2>All payout activity</h2><p>{payouts.total} payout record{payouts.total === 1 ? "" : "s"}.</p></div>
          </div>
          <MerchantPayoutTable
            payouts={payouts.payouts}
            title="Payout history"
          />
          <MerchantFinancePagination
            href={(nextPage) => `/merchant/finance/payout-history?page=${nextPage}`}
            page={payouts.page}
            pageCount={payouts.pageCount}
          />
        </section>
      </FinancePageLayout>
    );
  }

  if (view === "transactions") {
    const transactions = await getMerchantFinanceOrderHistory(merchant, { page });
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        <section className="merchant-panel merchant-dashboard-section">
          <div className="merchant-panel-heading">
            <div><h2>Order transactions</h2><p>{transactions.total} order{transactions.total === 1 ? "" : "s"} involving your products.</p></div>
          </div>
          <MerchantFinanceOrderTable
            orders={transactions.orders}
            title="Transaction history"
          />
          <MerchantFinancePagination
            href={(nextPage) => `/merchant/finance/transactions?page=${nextPage}`}
            page={transactions.page}
            pageCount={transactions.pageCount}
          />
        </section>
      </FinancePageLayout>
    );
  }

  if (view === "commission") {
    const [earnings, transactions] = await Promise.all([
      getMerchantFinanceEarnings(merchant),
      getMerchantFinanceOrderHistory(merchant, { page, settledOnly: true }),
    ]);
    const commissionRate = earnings.grossEarnings
      ? (earnings.platformCommission / earnings.grossEarnings) * 100
      : 0;
    return (
      <FinancePageLayout active={view} title={details.title} description={details.description}>
        <section className="merchant-metrics">
          <MerchantFinanceMetric detail="Captured on completed sales" label="Platform commission" tone="purple" value={earnings.platformCommission} />
          <MerchantFinanceMetric detail="Paid, fulfilled product sales" label="Customer product sales" value={earnings.totalSales} />
          <article className="merchant-metric-card is-blue">
            <span className="merchant-metric-top">Effective rate</span>
            <strong>{commissionRate.toFixed(2)}%</strong>
            <small>Commission relative to merchant earnings</small>
          </article>
        </section>
        <div className="merchant-info-banner" role="note">
          Effective rate is {commissionRate.toFixed(2)}% of merchant earnings. Commission is captured per order item using the Super Admin category/subcategory configuration at checkout.
        </div>
        <section className="merchant-panel merchant-dashboard-section">
          <MerchantFinanceOrderTable
            orders={transactions.orders}
            title="Platform commission transactions"
          />
          <MerchantFinancePagination
            href={(nextPage) => `/merchant/finance/commission?page=${nextPage}`}
            page={transactions.page}
            pageCount={transactions.pageCount}
          />
        </section>
      </FinancePageLayout>
    );
  }

  if (view === "statements") {
    return renderStatementPage({
      from,
      to,
      page,
      merchant,
    });
  }

  const finance = await getMerchantFinanceData(merchant);
  return (
    <FinancePageLayout active={view} title={details.title} description={details.description}>
      <MerchantPayoutAccountDetails profile={finance.profile} />
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div>
            <h2>Payout account change history</h2>
            <p>Requests, decisions, reviewers, and review times.</p>
          </div>
        </div>
        {finance.changeHistory.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Requested</th>
                  <th scope="col">Status</th>
                  <th scope="col">Reviewed</th>
                  <th scope="col">Reviewer</th>
                  <th scope="col">Review note</th>
                </tr>
              </thead>
              <tbody>
                {finance.changeHistory.map((change) => (
                  <tr key={change.id}>
                    <td>{new Date(change.requestedAt).toLocaleString("en-RW", { timeZone: "UTC" })}</td>
                    <td>{change.status}</td>
                    <td>{change.reviewedAt ? new Date(change.reviewedAt).toLocaleString("en-RW", { timeZone: "UTC" }) : "—"}</td>
                    <td>{change.reviewedBy ? `${change.reviewedBy.name} · ${change.reviewedBy.email}` : "—"}</td>
                    <td>{change.reviewNote ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <strong>No payout account changes</strong>
            <span>Approved and rejected account changes will appear here.</span>
          </div>
        )}
      </section>
      {isShopOwner ? (
        <MerchantFinanceActions
          availableBalance={finance.balance.available}
          destinations={finance.profile?.destinations ?? []}
          hasPendingChange={Boolean(finance.pendingChange)}
          isVerified={Boolean(finance.profile?.isVerified)}
          mode="account"
        />
      ) : (
        <div className="merchant-info-banner" role="note">
          Only the shop owner can change payout information. Staff can view
          masked account details but cannot submit changes.
        </div>
      )}
    </FinancePageLayout>
  );
}

async function renderStatementPage({
  from,
  to,
  page,
  merchant,
}: {
  from?: string;
  to?: string;
  page: number;
  merchant: Awaited<ReturnType<typeof requireMerchantPageUser>>;
}) {
  const details = viewDetails.statements;
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const formValues = { from: from || monthStart, to: to || today };
  const parsed = merchantFinancialStatementQuerySchema.safeParse(formValues);

  if (!parsed.success) {
    return (
      <FinancePageLayout active="statements" title={details.title} description={details.description}>
        <StatementDateForm from={formValues.from} to={formValues.to} />
        <p className="merchant-form-error" role="alert">
          {parsed.error.issues[0]?.message ?? "Choose a valid statement date range."}
        </p>
      </FinancePageLayout>
    );
  }

  const start = new Date(`${parsed.data.from}T00:00:00.000Z`);
  const end = new Date(`${parsed.data.to}T00:00:00.000Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  const query = `from=${parsed.data.from}&to=${parsed.data.to}`;
  const [earnings, transactions] = await Promise.all([
    getMerchantFinanceEarnings(merchant, { from: start, to: end }),
    getMerchantFinanceOrderHistory(merchant, {
      page,
      from: start,
      to: end,
      settledOnly: true,
    }),
  ]);
  return (
    <FinancePageLayout active="statements" title={details.title} description={details.description}>
      <StatementDateForm from={parsed.data.from} to={parsed.data.to} />
      <div className="merchant-form-actions">
        <a
          className="merchant-primary-action"
          href={`/api/seller/finance/statements?${query}`}
        >
          Download CSV statement <ArrowDownToLine size={15} />
        </a>
      </div>
      <section className="merchant-metrics">
        <MerchantFinanceMetric detail="Completed and payment-verified orders in period" label="Product sales" value={earnings.totalSales} />
        <MerchantFinanceMetric detail="Before refunds" label="Merchant earnings" tone="green" value={earnings.grossEarnings} />
        <MerchantFinanceMetric detail="Recorded refunded amounts" label="Refund deductions" tone="red" value={earnings.refundDeductions} />
        <MerchantFinanceMetric detail="After recorded refunds" label="Net earnings" tone="purple" value={earnings.netEarnings} />
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div><h2>Statement transactions</h2><p>{transactions.total} order records in the selected date range.</p></div>
        </div>
        <MerchantFinanceOrderTable
          orders={transactions.orders}
          title="Statement transactions"
        />
        <MerchantFinancePagination
          href={(nextPage) => `/merchant/finance/statements?${query}&page=${nextPage}`}
          page={transactions.page}
          pageCount={transactions.pageCount}
        />
      </section>
    </FinancePageLayout>
  );
}

function StatementDateForm({ from, to }: { from: string; to: string }) {
  return (
    <form action="/merchant/finance/statements" className="merchant-filter-form" method="get">
      <label>
        From
        <input defaultValue={from} max={to} name="from" required type="date" />
      </label>
      <label>
        To
        <input defaultValue={to} min={from} name="to" required type="date" />
      </label>
      <button className="merchant-secondary-action" type="submit">Apply dates</button>
    </form>
  );
}

function FinancePageLayout({
  active,
  title,
  description,
  children,
}: {
  active: FinanceView;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">
            <Link href="/merchant/finance">Workspace / Payments &amp; Earnings</Link>
          </div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {active === "available-balance" && (
          <Link className="merchant-primary-action" href="/merchant/finance/payout-requests">
            Request payout <ArrowUpRight size={15} />
          </Link>
        )}
      </div>
      <section className="merchant-panel">
        <MerchantFinanceNavigation active={active} />
      </section>
      {children}
    </div>
  );
}
