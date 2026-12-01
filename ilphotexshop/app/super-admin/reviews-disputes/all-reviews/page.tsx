import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Star } from "lucide-react";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "All Reviews | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function AllReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  await requireSuperAdminPageUser("/super-admin/reviews-disputes/all-reviews");
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q ?? "")
    .trim()
    .slice(0, 100);
  const parsedPage = Number.parseInt(
    Array.isArray(params.page) ? params.page[0] ?? "1" : params.page ?? "1",
    10,
  );
  const page = Number.isFinite(parsedPage)
    ? Math.max(1, Math.min(parsedPage, 500))
    : 1;
  const pageSize = 25;
  const where = query
    ? {
        OR: [
          { comment: { contains: query, mode: "insensitive" as const } },
          { product: { name: { contains: query, mode: "insensitive" as const } } },
          { reviewer: { name: { contains: query, mode: "insensitive" as const } } },
          { reviewer: { email: { contains: query, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const [rows, total, average] = await Promise.all([
    prisma.productReview.findMany({
      where,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        product: { select: { id: true, name: true } },
        reviewer: { select: { name: true, email: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    prisma.productReview.count({ where }),
    prisma.productReview.aggregate({ _avg: { rating: true } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Reviews &amp; Disputes / All Reviews
          </div>
          <h1>All Reviews</h1>
          <p>Customer ratings and comments recorded for marketplace products.</p>
        </div>
        <Star aria-hidden="true" size={25} />
      </div>

      <section aria-label="Review summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card">
          <span>Total reviews</span>
          <strong>{total.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card is-approved">
          <span>Average rating</span>
          <strong>{(average._avg.rating ?? 0).toFixed(1)} / 5</strong>
        </article>
      </section>

      <section className="super-admin-panel super-admin-records-panel">
        <div className="super-admin-records-toolbar">
          <div>
            <h2>Review records</h2>
            <p>{total.toLocaleString("en-RW")} matching reviews</p>
          </div>
          <form action="/super-admin/reviews-disputes/all-reviews" className="super-admin-record-search" role="search">
            <input
              aria-label="Search reviews"
              defaultValue={query}
              maxLength={100}
              name="q"
              placeholder="Search product, reviewer, or comment"
              type="search"
            />
            <button type="submit">Search</button>
          </form>
        </div>
        {rows.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Reviewer</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((review) => (
                  <tr key={review.id}>
                    <td>
                      <Link href={`/super-admin/records/products/${encodeURIComponent(review.product.id)}`}>
                        <strong>{review.product.name}</strong>
                      </Link>
                    </td>
                    <td>{review.reviewer.name}<small>{review.reviewer.email}</small></td>
                    <td><strong>{review.rating} / 5</strong></td>
                    <td>{review.comment || "No comment"}</td>
                    <td>{dateFormat.format(review.createdAt)}</td>
                    <td>
                      <Link
                        aria-label={`View review for ${review.product.name}`}
                        className="super-admin-view-action"
                        href={`/super-admin/reviews-disputes/all-reviews/${encodeURIComponent(review.id)}`}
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
            <Star aria-hidden="true" size={26} />
            <strong>No reviews found</strong>
            <span>Customer product reviews will appear here.</span>
          </div>
        )}
      </section>

      {totalPages > 1 && (
        <nav aria-label="Review pages" className="super-admin-audit-pagination">
          <span>Page {page} of {totalPages}</span>
          <div>
            {page > 1 && <Link href={`/super-admin/reviews-disputes/all-reviews?page=${page - 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}>Previous</Link>}
            {page < totalPages && <Link href={`/super-admin/reviews-disputes/all-reviews?page=${page + 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}>Next</Link>}
          </div>
        </nav>
      )}
    </div>
  );
}
