import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { Suspense } from "react";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerRefundRequests } from "@/lib/data-access/orders";

export const metadata: Metadata = {
  title: "Returns & refunds | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const amountFormat = new Intl.NumberFormat("en-RW");

export default function CustomerReturnsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading returns…</div>}>
      <CustomerReturnsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomerReturnsContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [customer, params] = await Promise.all([
    requireCustomerPageUser("/account/returns"),
    searchParams,
  ]);
  const requestedPage = Number.parseInt(
    Array.isArray(params.page) ? params.page[0] ?? "1" : params.page ?? "1",
    10,
  );
  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.min(500, requestedPage))
    : 1;
  const offset = (page - 1) * pageSize;
  const result = await getCustomerRefundRequests(
    customer.id,
    pageSize,
    offset,
  );

  function pageHref(nextPage: number) {
    return nextPage > 1 ? `/account/returns?page=${nextPage}` : "/account/returns";
  }

  return (
    <CustomerPortalLayout active="returns">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">
              Account / Orders / Returns &amp; refunds
            </span>
            <h1>Returns &amp; refunds</h1>
            <p>Request a refund from an order and track every review decision.</p>
          </div>
          <Link className="customer-orders-back" href="/orders">
            <ArrowLeft aria-hidden="true" size={16} /> My orders
          </Link>
        </div>

        <section className="customer-orders-panel">
          {result.requests.length ? (
            <>
              <div className="customer-orders-table-wrap customer-refunds-table-wrap customer-orders-desktop">
                <table className="customer-orders-table">
                  <thead>
                    <tr>
                      <th scope="col">Order</th>
                      <th scope="col">Requested</th>
                      <th scope="col">Amount</th>
                      <th scope="col">Reason</th>
                      <th scope="col">Status</th>
                      <th scope="col">Latest update</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.requests.map((request) => (
                      <tr key={request.id}>
                        <td>
                          <strong>#{request.orderId.slice(-8).toUpperCase()}</strong>
                        </td>
                        <td>{dateFormat.format(request.createdAt)}</td>
                        <td>
                          {amountFormat.format(request.amount)} {request.currency.trim()}
                        </td>
                        <td>
                          <span className="customer-refund-reason">{request.reason}</span>
                        </td>
                        <td>
                          <span className={`customer-refund-status is-${request.status}`}>
                            {request.status}
                          </span>
                        </td>
                        <td>
                          {request.refundedAt
                            ? `Refunded ${dateFormat.format(request.refundedAt)}`
                            : request.reviewedAt
                              ? `Reviewed ${dateFormat.format(request.reviewedAt)}`
                              : "Awaiting review"}
                        </td>
                        <td>
                          <Link
                            className="customer-order-view"
                            href={`/orders/${encodeURIComponent(request.orderId)}`}
                          >
                            View order
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="customer-orders-cards">
                {result.requests.map((request) => (
                  <article className="customer-order-card" key={request.id}>
                    <div className="customer-order-card-heading">
                      <div>
                        <strong>Order #{request.orderId.slice(-8).toUpperCase()}</strong>
                        <time dateTime={request.createdAt.toISOString()}>
                          {dateFormat.format(request.createdAt)}
                        </time>
                      </div>
                      <span className={`customer-refund-status is-${request.status}`}>
                        {request.status}
                      </span>
                    </div>
                    <div className="customer-order-card-details">
                      <div>
                        <span>Requested amount</span>
                        <strong>
                          {amountFormat.format(request.amount)} {request.currency.trim()}
                        </strong>
                      </div>
                    </div>
                    <p className="customer-refund-reason">{request.reason}</p>
                    <small>
                      {request.refundedAt
                        ? `Refunded ${dateFormat.format(request.refundedAt)}`
                        : request.reviewedAt
                          ? `Reviewed ${dateFormat.format(request.reviewedAt)}`
                          : "Awaiting review"}
                    </small>
                    <Link
                      className="customer-order-card-action"
                      href={`/orders/${encodeURIComponent(request.orderId)}`}
                    >
                      View order and updates
                    </Link>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <div className="customer-orders-empty">
              <RotateCcw aria-hidden="true" size={28} />
              <strong>No return or refund requests yet</strong>
              <span>
                Open an order to submit a request. Updates and decisions will appear here.
              </span>
              <Link className="customer-orders-next" href="/orders">
                Browse my orders <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
          )}

          {result.total > pageSize && (
            <div className="customer-orders-pagination">
              <span>
                Showing {offset + 1}–{Math.min(offset + pageSize, result.total)} of {result.total}
              </span>
              <div>
                {page > 1 && (
                  <Link className="customer-orders-back" href={pageHref(page - 1)}>
                    <ArrowLeft aria-hidden="true" size={15} /> Previous
                  </Link>
                )}
                {offset + pageSize < result.total && (
                  <Link className="customer-orders-next" href={pageHref(page + 1)}>
                    Next <ArrowRight aria-hidden="true" size={15} />
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
