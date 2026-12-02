import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import OrderNotificationRetryAction from "@/components/super-admin/order-notification-retry-action";
import { getSuperAdminOrderNotificationDetail } from "@/lib/data-access/super-admin-order-notifications";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Order notification | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

function maskRecipient(recipient: string | null) {
  if (!recipient) return "Not set";
  const emailSeparator = recipient.indexOf("@");
  if (emailSeparator > 0) {
    return `${recipient[0]}***${recipient.slice(emailSeparator)}`;
  }
  if (recipient.length <= 4) return "*".repeat(recipient.length);
  return `${recipient.slice(0, 2)}${"*".repeat(recipient.length - 4)}${recipient.slice(-2)}`;
}

export default function OrderNotificationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading notification…</div>}>
      <OrderNotificationDetailContent params={params} />
    </Suspense>
  );
}

async function OrderNotificationDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const notification = await getSuperAdminOrderNotificationDetail(parsedId.data);
  if (!notification) notFound();
  const title = "Order notification";
  const recipientAccount =
    notification.recipientType === "merchant"
      ? notification.merchant
      : notification.customer;
  const orderReference = notification.orderId
    ? `#${notification.orderId.slice(-8).toUpperCase()}`
    : "General";
  const fields = [
    { label: "Notification ID", value: notification.id },
    { label: "Order reference", value: orderReference },
    { label: "Recipient type", value: notification.recipientType },
    { label: "Order customer", value: notification.customer.name ?? "Unknown customer" },
    { label: "Recipient account", value: recipientAccount?.name ?? "Unknown account" },
    { label: "Channel", value: notification.channel.replaceAll("_", " ") },
    { label: "Event", value: notification.eventType.replaceAll("_", " ") },
    { label: "Title", value: notification.title },
    { label: "Message", value: notification.body },
    { label: "Recipient email", value: notification.recipient ?? "Not set" },
    { label: "Status", value: notification.status },
    { label: "Delivery error", value: notification.error ?? "None recorded" },
    { label: "Created (UTC)", value: dateFormat.format(notification.createdAt) },
    {
      label: "Processing (UTC)",
      value: notification.processingAt
        ? dateFormat.format(notification.processingAt)
        : "Not processing",
    },
    {
      label: "Sent (UTC)",
      value: notification.sentAt ? dateFormat.format(notification.sentAt) : "Not sent",
    },
    {
      label: "Read (UTC)",
      value: notification.readAt ? dateFormat.format(notification.readAt) : "Not read",
    },
  ];
  const exportFields = fields
    .filter(
      ({ label }) =>
        label !== "Delivery error",
    )
    .map((field) =>
      field.label === "Recipient email"
        ? { ...field, value: maskRecipient(notification.recipient) }
        : field,
    );
  const canRetry =
    notification.channel === "email" &&
    (notification.status === "failed" ||
      notification.status === "unavailable");

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Communication Center / Notifications / Record
          </div>
          <h1>{title}</h1>
          <p>The PDF masks recipient details and omits provider error text.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/communication/notifications">
          <ArrowLeft size={16} /> Back to notification activity
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Order notification record</span>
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
        {canRetry && <OrderNotificationRetryAction id={notification.id} />}
        <SuperAdminRecordActions
          fields={exportFields}
          recordId={notification.id}
          title={title}
        />
      </article>
    </div>
  );
}
