import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { History, Star, Users } from "lucide-react";
import {
  getMerchantCustomers,
  type MerchantCustomerSegment,
} from "@/lib/data-access/merchant-portal";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import MerchantLoadingState from "@/components/merchant/loading-state";

export const metadata: Metadata = { title: "Customers | Merchant portal" };
const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeZone: "UTC",
});
type SearchParams = Promise<{
  page?: string | string[];
  segment?: string | string[];
}>;

function customerPageHref(segment: MerchantCustomerSegment, page: number) {
  const params = new URLSearchParams();
  if (segment !== "all") params.set("segment", segment);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/merchant/customers${query ? `?${query}` : ""}`;
}

export default function MerchantCustomersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantCustomersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantCustomersContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireMerchantWorkspacePermission("customers.view");
  const params = await searchParams;
  const rawSegment = Array.isArray(params.segment)
    ? params.segment[0]
    : params.segment;
  const segment: MerchantCustomerSegment =
    rawSegment === "new" || rawSegment === "repeat" ? rawSegment : "all";
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = Number.parseInt(rawPage ?? "1", 10);
  const requestedPage =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 100_000)
      : 1;
  const data = await getMerchantCustomers(segment, requestedPage);
  if (data.page > data.pageCount) {
    redirect(customerPageHref(segment, data.pageCount));
  }
  const firstItem = data.total
    ? (data.page - 1) * data.pageSize + 1
    : 0;
  const lastItem = Math.min(data.page * data.pageSize, data.total);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Customers</div>
          <h1>My Customers</h1>
        </div>
      </div>

      <section aria-label="Customer totals" className="merchant-metrics">
        <div className="merchant-metric-card">
          <span className="merchant-metric-top">All customers</span>
          <strong>{numberFormat.format(data.totalCustomers)}</strong>
        </div>
        <div className="merchant-metric-card is-blue">
          <span className="merchant-metric-top">New · last 30 days</span>
          <strong>{numberFormat.format(data.newCustomers)}</strong>
        </div>
        <div className="merchant-metric-card is-green">
          <span className="merchant-metric-top">Repeat customers</span>
          <strong>{numberFormat.format(data.repeatCustomers)}</strong>
        </div>
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <nav aria-label="Customer segments" className="merchant-filter-tabs">
          <Link
            aria-current={segment === "all" ? "page" : undefined}
            className={segment === "all" ? "is-active" : ""}
            href={customerPageHref("all", 1)}
          >
            All customers
            <span>{numberFormat.format(data.totalCustomers)}</span>
          </Link>
          <Link
            aria-current={segment === "new" ? "page" : undefined}
            className={segment === "new" ? "is-active" : ""}
            href={customerPageHref("new", 1)}
          >
            New · last 30 days
            <span>{numberFormat.format(data.newCustomers)}</span>
          </Link>
          <Link
            aria-current={segment === "repeat" ? "page" : undefined}
            className={segment === "repeat" ? "is-active" : ""}
            href={customerPageHref("repeat", 1)}
          >
            Repeat customers
            <span>{numberFormat.format(data.repeatCustomers)}</span>
          </Link>
        </nav>

        {data.customers.length ? (
          <>
            <div className="merchant-table-wrap">
              <table className="merchant-table">
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Orders</th>
                    <th scope="col">Units</th>
                    <th scope="col">Total purchases</th>
                    <th scope="col">Last purchase</th>
                    <th scope="col">History & reviews</th>
                  </tr>
                </thead>
                <tbody>
                  {data.customers.map((customer) => (
                    <tr key={customer.id}>
                      <td>
                        <strong>{customer.name}</strong>
                        <small>
                          First purchase: {dateFormat.format(customer.firstPurchase)}
                        </small>
                      </td>
                      <td>
                        {customer.phone ??
                          (customer.hasActiveOrder
                            ? "Not provided"
                            : "Shown during active fulfillment")}
                      </td>
                      <td>{numberFormat.format(customer.orders)}</td>
                      <td>{numberFormat.format(customer.units)}</td>
                      <td>{numberFormat.format(customer.purchases)} RWF</td>
                      <td>{dateFormat.format(customer.lastPurchase)}</td>
                      <td>
                        <div className="merchant-customer-actions">
                          <Link
                            aria-label={`Purchase history for ${customer.name}`}
                            className="merchant-table-action"
                            href={`/merchant/customers/history?customerId=${encodeURIComponent(customer.id)}`}
                          >
                            <History aria-hidden="true" size={15} />
                            History
                          </Link>
                          <Link
                            aria-label={`Reviews by ${customer.name}`}
                            className="merchant-table-action"
                            href={`/merchant/customers/reviews?customerId=${encodeURIComponent(customer.id)}`}
                          >
                            <Star aria-hidden="true" size={15} />
                            Reviews
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav aria-label="Customer pages" className="merchant-pagination">
              <span>
                Showing {numberFormat.format(firstItem)}–
                {numberFormat.format(lastItem)} of {numberFormat.format(data.total)}
              </span>
              <div>
                {data.page > 1 && (
                  <Link
                    className="merchant-secondary-action"
                    href={customerPageHref(segment, data.page - 1)}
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
                    href={customerPageHref(segment, data.page + 1)}
                  >
                    Next
                  </Link>
                )}
              </div>
            </nav>
          </>
        ) : (
          <div className="merchant-empty-state">
            <Users aria-hidden="true" size={28} />
            <strong>
              {segment === "repeat"
                ? "No repeat customers yet"
                : segment === "new"
                  ? "No new customers in the last 30 days"
                  : "No customers yet"}
            </strong>
          </div>
        )}
      </section>
    </div>
  );
}
