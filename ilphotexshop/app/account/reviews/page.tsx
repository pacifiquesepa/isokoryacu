import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Star } from "lucide-react";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { requireCustomerPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "My reviews | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function CustomerReviewsPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading reviews…</div>}>
      <CustomerReviewsContent />
    </Suspense>
  );
}

async function CustomerReviewsContent() {
  await connection();
  const customer = await requireCustomerPageUser("/account/reviews");
  const reviews = await prisma.productReview.findMany({
    where: { reviewerId: customer.id },
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      updatedAt: true,
      product: {
        select: { id: true, name: true, image: true, seller: true },
      },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
  });
  const average = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0;

  return (
    <CustomerPortalLayout active="reviews">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Reviews &amp; Ratings</span>
            <h1>My Reviews</h1>
            <p>Verified-purchase feedback you have submitted.</p>
          </div>
          <Link className="customer-orders-back" href="/orders">Write a review</Link>
        </div>

        <section aria-label="Review summary" className="customer-payment-stats">
          <article className="customer-payment-stat-card is-blue">
            <span className="customer-payment-stat-icon is-blue"><Star size={18} /></span>
            <div className="customer-payment-stat-copy">
              <small>Your reviews</small>
              <strong>{reviews.length}</strong>
              <span>Verified purchase reviews</span>
            </div>
          </article>
          <article className="customer-payment-stat-card is-yellow">
            <span className="customer-payment-stat-icon is-amber"><Star size={18} /></span>
            <div className="customer-payment-stat-copy">
              <small>Average rating</small>
              <strong>{average.toFixed(1)} / 5</strong>
              <span>Across your reviews</span>
            </div>
          </article>
        </section>

        {reviews.length ? (
          <section className="customer-orders-table-wrap">
            <table className="customer-orders-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Rating</th>
                  <th>Review</th>
                  <th>Updated</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((review) => (
                  <tr key={review.id}>
                    <td>
                      <strong>{review.product.name}</strong>
                      <small>{review.product.seller}</small>
                    </td>
                    <td>{review.rating} / 5</td>
                    <td>{review.comment || "No written comment"}</td>
                    <td>{dateFormat.format(review.updatedAt)}</td>
                    <td>
                      <Link className="customer-order-view" href={`/account/reviews/${encodeURIComponent(review.id)}`}>
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <section className="customer-orders-empty">
            <Star aria-hidden="true" size={28} />
            <strong>No reviews yet</strong>
            <span>Deliveries allow you to write verified-purchase reviews.</span>
            <Link className="customer-order-card-action" href="/orders?status=delivered">
              View delivered orders
            </Link>
          </section>
        )}
      </div>
    </CustomerPortalLayout>
  );
}
