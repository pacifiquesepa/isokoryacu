import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminDisputeDetail } from "@/lib/data-access/super-admin-orders";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SuperAdminDisputeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const dispute = await getSuperAdminDisputeDetail(parsedId.data);
  if (!dispute) notFound();

  const title = `Dispute · Order ${dispute.orderId.slice(-8).toUpperCase()}`;
  const fields = [
    { label: "Dispute ID", value: dispute.id },
    { label: "Order ID", value: dispute.orderId },
    { label: "Order status", value: dispute.order.status },
    {
      label: "Customer",
      value: dispute.order.customer.name || dispute.order.customer.email,
    },
    { label: "Customer email", value: dispute.order.customer.email },
    { label: "Opened by user ID", value: dispute.openedById },
    { label: "Assigned to user ID", value: dispute.assignedToId ?? "Unassigned" },
    { label: "Reason", value: dispute.reason },
    { label: "Resolution", value: dispute.resolution ?? "Not resolved" },
    { label: "Status", value: dispute.status },
    { label: "Created", value: dateFormat.format(dispute.createdAt) },
    {
      label: "Resolved",
      value: dispute.resolvedAt ? dateFormat.format(dispute.resolvedAt) : "Not resolved",
    },
    {
      label: "Closed",
      value: dispute.closedAt ? dateFormat.format(dispute.closedAt) : "Not closed",
    },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Order Management / Disputes / Record
          </div>
          <h1>{title}</h1>
          <p>Customer dispute record and resolution history.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/orders/disputes">
          <ArrowLeft size={16} /> Back to disputes
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Order dispute record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={dispute.id} title={title} />
      </article>
    </div>
  );
}
