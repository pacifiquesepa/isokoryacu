import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import ProductReviewForm from "@/components/orders/product-review-form";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { requireCustomerPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Review details | ILPhotoX Shop" };
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function CustomerReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading review…</div>}>
      <CustomerReviewDetailContent params={params} />
    </Suspense>
  );
}

async function CustomerReviewDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [customer, { id }] = await Promise.all([
    requireCustomerPageUser("/account/reviews"),
    params,
  ]);
  const review = await prisma.productReview.findFirst({
    where: { id, reviewerId: customer.id },
    select: {
      id: true,
      rating: true,
      comment: true,
      imageMime: true,
      createdAt: true,
      updatedAt: true,
      product: {
        select: { id: true, name: true, image: true, seller: true },
      },
    },
  });
  if (!review) notFound();
  const fields = [
    { label: "Review ID", value: review.id },
    { label: "Product", value: review.product.name },
    { label: "Merchant", value: review.product.seller },
    { label: "Rating", value: `${review.rating} / 5` },
    { label: "Review", value: review.comment || "No written comment" },
    { label: "Verified purchase", value: "Yes" },
    { label: "Created", value: dateFormat.format(review.createdAt) },
    { label: "Updated", value: dateFormat.format(review.updatedAt) },
  ];
  return (
    <CustomerPortalLayout active="reviews">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Reviews / Review details</span>
            <h1>{review.product.name}</h1>
            <p>Verified-purchase review · {review.rating} / 5 stars</p>
          </div>
          <Link className="customer-orders-back" href="/account/reviews">
            My Reviews
          </Link>
        </div>
        <section className="customer-account-card customer-review-detail-card">
          <div className="customer-review-detail-product">
            <Image
              alt={review.product.name}
              height={180}
              src={review.product.image}
              unoptimized
              width={180}
            />
            <div>
              <h2>{review.product.name}</h2>
              <p>{review.product.seller}</p>
              <strong>{review.rating} / 5 stars</strong>
            </div>
          </div>
          {review.imageMime && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt="Customer review"
              className="customer-review-photo"
              src={`/api/reviews/${encodeURIComponent(review.id)}/photo`}
            />
          )}
          <ProductReviewForm
            initialReview={{ rating: review.rating, comment: review.comment }}
            productId={review.product.id}
            productName={review.product.name}
          />
        </section>
        <section className="customer-account-card">
          <SuperAdminRecordActions
            fields={fields}
            recordId={review.id}
            title={`Review - ${review.product.name}`}
          />
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
