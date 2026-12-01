import Image from "next/image";
import { notFound } from "next/navigation";
import { userIdSchema } from "@/lib/validation/users";
import { getSuperAdminReviewDetail } from "@/lib/data-access/super-admin-reviews";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";

export default async function SuperAdminReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const review = await getSuperAdminReviewDetail(parsedId.data);
  if (!review) notFound();

  const date = new Intl.DateTimeFormat("en-RW", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(review.createdAt);
  const title = `Product review · ${review.product.name}`;
  const fields = [
    { label: "Review ID", value: review.id },
    { label: "Rating", value: `${review.rating} / 5` },
    { label: "Comment", value: review.comment || "No comment" },
    { label: "Product", value: review.product.name },
    { label: "Product ID", value: review.product.id },
    { label: "Reviewer", value: review.reviewer.name },
    { label: "Reviewer email", value: review.reviewer.email },
    { label: "Created at (UTC)", value: date },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Reviews &amp; Disputes / All Reviews / Review
          </div>
          <h1>{title}</h1>
          <p>Customer review details for the selected marketplace product.</p>
        </div>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Product review record</span>
          </div>
        </header>
        <dl className="super-admin-record-fields">
          {fields.map((field) => (
            <div className="super-admin-record-field" key={field.label}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
        <SuperAdminRecordActions
          fields={fields}
          recordId={review.id}
          title={title}
        />
      </article>
    </div>
  );
}
