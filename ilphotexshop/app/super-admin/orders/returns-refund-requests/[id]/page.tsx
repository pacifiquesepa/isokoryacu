import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminRefundDetail } from "@/lib/data-access/super-admin-orders";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SuperAdminRefundDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const refund = await getSuperAdminRefundDetail(parsedId.data);
  if (!refund) notFound();

  const title = `Refund request · Order ${refund.orderId.slice(-8).toUpperCase()}`;
  const fields = [
    { label: "Refund request ID", value: refund.id },
    { label: "Order ID", value: refund.orderId },
    { label: "Order status", value: refund.order.status },
    {
      label: "Customer",
      value: refund.order.customer.name || refund.order.customer.email,
    },
    { label: "Customer email", value: refund.order.customer.email },
    { label: "Amount requested", value: `${refund.amount.toLocaleString("en-RW")} ${refund.currency.trim()}` },
    { label: "Reason", value: refund.reason },
    { label: "Status", value: refund.status },
    { label: "Requested", value: dateFormat.format(refund.createdAt) },
    {
      label: "Reviewed",
      value: refund.reviewedAt ? dateFormat.format(refund.reviewedAt) : "Not reviewed",
    },
    {
      label: "Refund recorded",
      value: refund.refundedAt ? dateFormat.format(refund.refundedAt) : "Not recorded",
    },
    { label: "Reviewed by user ID", value: refund.reviewedById ?? "Not reviewed" },
    {
      label: "Payment execution",
      value: "This record tracks the decision only; no payment transfer is executed.",
    },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Order Management / Refund Requests / Record
          </div>
          <h1>{title}</h1>
          <p>Refund request details and recorded decision history.</p>
        </div>
        <Link
          className="super-admin-back-action"
          href="/super-admin/orders/returns-refund-requests"
        >
          <ArrowLeft size={16} /> Back to refund requests
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Refund request record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={refund.id} title={title} />
      </article>
    </div>
  );
}
