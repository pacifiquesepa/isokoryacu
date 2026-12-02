import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { History, Users } from "lucide-react";
import MerchantLoadingState from "@/components/merchant/loading-state";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import { getMerchantCustomerPurchaseHistory } from "@/lib/data-access/merchant-portal";

export const metadata: Metadata = {
  title: "Customer purchase history | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeZone: "UTC",
});
type SearchParams = Promise<{
  customerId?: string | string[];
  page?: string | string[];
}>;

function historyHref(page: number, customerId?: string) {
  const params = new URLSearchParams();
  if (customerId) params.set("customerId", customerId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/merchant/customers/history${query ? `?${query}` : ""}`;
}

export default function MerchantCustomerHistoryPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantCustomerHistoryContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantCustomerHistoryContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireMerchantWorkspacePermission("customers.view");
  const params = await searchParams;
  const rawCustomerId = Array.isArray(params.customerId)
    ? params.customerId[0]
    : params.customerId;
  const customerId = rawCustomerId?.trim() || undefined;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = Number.parseInt(rawPage ?? "1", 10);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 100_000)
      : 1;
  const data = await getMerchantCustomerPurchaseHistory(page, customerId);
  if (data.page > data.pageCount) {
    redirect(historyHref(data.pageCount, customerId));
  }
  const firstItem = data.total
    ? (data.page - 1) * data.pageSize + 1
    : 0;
  const lastItem = Math.min(data.page * data.pageSize, data.total);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Customers / Purchase history</div>
          <h1>
            {data.customer
              ? `${data.customer.name} · Purchase history`
              : "Customer Purchase History"}
          </h1>
        </div>
      </div>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div>
            <h2>{numberFormat.format(data.total)} purchased items</h2>
          </div>
          {customerId && data.customer && (
            <Link
              className="merchant-panel-link"
              href={`/merchant/customers/reviews?customerId=${encodeURIComponent(data.customer.id)}`}
            >
              Customer reviews
            </Link>
          )}
        </div>

        {customerId && !data.customer ? (
          <div className="merchant-empty-state">
            <Users aria-hidden="true" size={28} />
            <strong>Customer not found</strong>
          </div>
        ) : data.purchases.length ? (
          <>
            <div className="merchant-table-wrap">
              <table className="merchant-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Order</th>
                    <th scope="col">Product</th>
                    <th scope="col">Quantity</th>
                    <th scope="col">Purchase amount</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.purchases.map((purchase) => (
                    <tr key={purchase.id}>
                      <td>{dateFormat.format(purchase.order.createdAt)}</td>
                      <td>
                        <Link
                          className="merchant-panel-link"
                          href={`/merchant/customers/history?customerId=${encodeURIComponent(purchase.order.customer.id)}`}
                        >
                          {purchase.order.customer.name}
                        </Link>
                      </td>
                      <td>
                        <Link
                          className="merchant-panel-link"
                          href={`/merchant/orders/${encodeURIComponent(purchase.order.id)}`}
                        >
                          #{purchase.order.id.slice(-8).toUpperCase()}
                        </Link>
                      </td>
                      <td>{purchase.productName}</td>
                      <td>{numberFormat.format(purchase.quantity)}</td>
                      <td>
                        {numberFormat.format(purchase.lineTotal)}{" "}
                        {purchase.order.currency}
                      </td>
                      <td>
                        <span className={`merchant-status is-${purchase.order.status}`}>
                          {purchase.order.status.replaceAll("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Purchase history pages" className="merchant-pagination">
              <span>
                Showing {numberFormat.format(firstItem)}–
                {numberFormat.format(lastItem)} of {numberFormat.format(data.total)}
              </span>
              <div>
                {data.page > 1 && (
                  <Link
                    className="merchant-secondary-action"
                    href={historyHref(data.page - 1, customerId)}
                  >
                    Previous
                  </Link>
                )}
                <span>
                  Page {numberFormat.format(data.page)} of{" "}
                  {numberFormat.format(data.pageCount)}
                </span>
                {data.page < data.pageCount && (
                  <Link
                    className="merchant-primary-action"
                    href={historyHref(data.page + 1, customerId)}
                  >
                    Next
                  </Link>
                )}
              </div>
            </nav>
          </>
        ) : (
          <div className="merchant-empty-state">
            <History aria-hidden="true" size={28} />
            <strong>No purchase history yet</strong>
          </div>
        )}
      </section>
    </div>
  );
}
