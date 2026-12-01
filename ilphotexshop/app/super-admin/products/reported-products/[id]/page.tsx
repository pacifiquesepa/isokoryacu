import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ProductReportActions from "@/components/super-admin/product-report-actions";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminProductReportDetail } from "@/lib/data-access/super-admin-product-management";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeZone: "UTC",
});

export default async function ProductReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const report = await getSuperAdminProductReportDetail(parsedId.data);
  if (!report) notFound();

  const title = `Product report · ${report.product.name}`;
  const fields = [
    { label: "Report ID", value: report.id },
    { label: "Product", value: report.product.name },
    { label: "Product ID", value: report.product.id },
    { label: "Merchant", value: report.product.seller },
    { label: "Reporter", value: report.reporter.name },
    { label: "Reporter ID", value: report.reporter.id },
    { label: "Reason", value: report.reason },
    { label: "Status", value: report.status },
    { label: "Submitted", value: dateFormat.format(report.createdAt) },
    { label: "Review note", value: report.reviewNote ?? "No review note" },
    {
      label: "Reviewed",
      value: report.reviewedAt ? dateFormat.format(report.reviewedAt) : "Not reviewed",
    },
    { label: "Reviewed by", value: report.reviewedBy?.name ?? "Not reviewed" },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Product Management / Reported Products / Report
          </div>
          <h1>{title}</h1>
          <p>Customer report details and moderation history.</p>
        </div>
        <Link
          className="super-admin-back-action"
          href="/super-admin/products/reported-products"
        >
          <ArrowLeft size={16} /> Back to reports
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Product report record</span>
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
        <div className="super-admin-detail-actions">
          <Link
            className="super-admin-view-action"
            href={`/super-admin/records/products/${encodeURIComponent(report.product.id)}`}
          >
            View product record
          </Link>
          {report.status === "pending" && (
            <ProductReportActions reportId={report.id} />
          )}
        </div>
        <SuperAdminRecordActions fields={fields} recordId={report.id} title={title} />
      </article>
    </div>
  );
}
