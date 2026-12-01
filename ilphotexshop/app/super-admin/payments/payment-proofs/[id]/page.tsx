import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminPaymentProofDetail } from "@/lib/data-access/order-payment-proofs";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SuperAdminPaymentProofDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const proof = await getSuperAdminPaymentProofDetail(parsedId.data);
  if (!proof) notFound();

  const title = `Payment proof · Order ${proof.order.id.slice(-8).toUpperCase()}`;
  const fields = [
    { label: "Proof ID", value: proof.id },
    { label: "Order ID", value: proof.order.id },
    { label: "Order status", value: proof.order.status },
    { label: "Customer", value: proof.customer.name || proof.customer.email },
    { label: "Customer email", value: proof.customer.email },
    {
      label: "Payment method",
      value: proof.method === "bank_transfer" ? "Bank transfer" : "Mobile money",
    },
    { label: "Amount", value: `${proof.amount.toLocaleString("en-RW")} ${proof.currency}` },
    { label: "Transaction reference", value: proof.transactionReference },
    { label: "Receipt filename", value: proof.documentName },
    { label: "Receipt content type", value: proof.documentMimeType },
    { label: "Status", value: proof.status },
    { label: "Review reason", value: proof.reviewReason ?? "None recorded" },
    {
      label: "Submitted at (UTC)",
      value: dateFormat.format(proof.createdAt),
    },
    {
      label: "Reviewed at (UTC)",
      value: proof.reviewedAt ? dateFormat.format(proof.reviewedAt) : "Not reviewed",
    },
    {
      label: "Reviewed by",
      value: proof.reviewedBy
        ? `${proof.reviewedBy.name} · ${proof.reviewedBy.email}`
        : "Not reviewed",
    },
    {
      label: "Receipt attachment",
      value: "The receipt file is not embedded in exports; use the protected download link.",
    },
  ];
  const exportFields = fields.map((field) =>
    field.label === "Transaction reference"
      ? {
          ...field,
          value: `****${proof.transactionReference.slice(-4)}`,
        }
      : field,
  );

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Payment Management / Payment Proofs / Record
          </div>
          <h1>{title}</h1>
          <p>Protected payment evidence and its review history.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/payments/payment-proofs">
          <ArrowLeft size={16} /> Back to payment proofs
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Payment proof record</span>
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
        <Link
          className="super-admin-view-action"
          href={`/api/super-admin/payments/payment-proofs/${encodeURIComponent(proof.id)}/document`}
        >
          View protected receipt
        </Link>
        <SuperAdminRecordActions
          fields={exportFields}
          recordId={proof.id}
          title={title}
        />
      </article>
    </div>
  );
}
