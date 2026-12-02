import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageSquareText, Star, Users } from "lucide-react";
import MerchantLoadingState from "@/components/merchant/loading-state";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import { getMerchantCustomerReviews } from "@/lib/data-access/merchant-portal";

export const metadata: Metadata = {
  title: "Customer reviews | Merchant portal",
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

function reviewsHref(page: number, customerId?: string) {
  const params = new URLSearchParams();
  if (customerId) params.set("customerId", customerId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/merchant/customers/reviews${query ? `?${query}` : ""}`;
}

export default function MerchantCustomerReviewsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantCustomerReviewsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantCustomerReviewsContent({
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
  const data = await getMerchantCustomerReviews(page, customerId);
  if (data.page > data.pageCount) {
    redirect(reviewsHref(data.pageCount, customerId));
  }
  const firstItem = data.total
    ? (data.page - 1) * data.pageSize + 1
    : 0;
  const lastItem = Math.min(data.page * data.pageSize, data.total);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Customers / Reviews</div>
          <h1>Customer Reviews</h1>
        </div>
      </div>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <h2>{numberFormat.format(data.total)} reviews</h2>
          {customerId && (
            <Link
              className="merchant-panel-link"
              href={`/merchant/customers/history?customerId=${encodeURIComponent(customerId)}`}
            >
              Purchase history
            </Link>
          )}
        </div>

        {data.reviews.length ? (
          <>
            <div className="merchant-table-wrap">
              <table className="merchant-table">
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Product</th>
                    <th scope="col">Rating</th>
                    <th scope="col">Review</th>
                    <th scope="col">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reviews.map((review) => (
                    <tr key={review.id}>
                      <td>
                        <Link
                          className="merchant-panel-link"
                          href={`/merchant/customers/history?customerId=${encodeURIComponent(review.reviewer.id)}`}
                        >
                          {review.reviewer.name}
                        </Link>
                      </td>
                      <td>
                        <Link
                          className="merchant-panel-link"
                          href={`/merchant/products/${encodeURIComponent(review.product.id)}`}
                        >
                          {review.product.name}
                        </Link>
                      </td>
                      <td>
                        <span
                          aria-label={`${review.rating} out of 5 stars`}
                          className="merchant-customer-rating"
                        >
                          <Star aria-hidden="true" size={15} />
                          {review.rating}/5
                        </span>
                      </td>
                      <td>
                        {review.comment?.trim() || (
                          <span className="merchant-quick-panel-detail">
                            No written comment
                          </span>
                        )}
                      </td>
                      <td>{dateFormat.format(review.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Review pages" className="merchant-pagination">
              <span>
                Showing {numberFormat.format(firstItem)}–
                {numberFormat.format(lastItem)} of {numberFormat.format(data.total)}
              </span>
              <div>
                {data.page > 1 && (
                  <Link
                    className="merchant-secondary-action"
                    href={reviewsHref(data.page - 1, customerId)}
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
                    href={reviewsHref(data.page + 1, customerId)}
                  >
                    Next
                  </Link>
                )}
              </div>
            </nav>
          </>
        ) : (
          <div className="merchant-empty-state">
            {customerId ? (
              <Users aria-hidden="true" size={28} />
            ) : (
              <MessageSquareText aria-hidden="true" size={28} />
            )}
            <strong>
              {customerId
                ? "No reviews from this customer"
                : "No customer reviews yet"}
            </strong>
          </div>
        )}
      </section>
    </div>
  );
}
