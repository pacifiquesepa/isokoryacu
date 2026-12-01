import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminAnnouncementDetail } from "@/lib/data-access/super-admin-announcements";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Announcement record | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function AnnouncementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading announcement…</div>}>
      <AnnouncementDetailContent params={params} />
    </Suspense>
  );
}

async function AnnouncementDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const announcement = await getSuperAdminAnnouncementDetail(parsedId.data);
  if (!announcement) notFound();
  const title = "In-app announcement";
  const fields = [
    { label: "Announcement ID", value: announcement.id },
    { label: "Title", value: announcement.title },
    { label: "Message", value: announcement.message },
    { label: "Audience", value: announcement.audience.replaceAll("_", " ") },
    { label: "Priority", value: announcement.priority },
    { label: "Status", value: announcement.status },
    { label: "Recipients", value: String(announcement.recipientCount) },
    { label: "Dismissals", value: String(announcement.dismissalCount) },
    { label: "Created by", value: announcement.createdByName },
    { label: "Cancelled by", value: announcement.cancelledByName ?? "Not cancelled" },
    { label: "Starts (UTC)", value: dateFormat.format(announcement.startsAt) },
    { label: "Ends (UTC)", value: dateFormat.format(announcement.endsAt) },
    {
      label: "Cancelled (UTC)",
      value: announcement.cancelledAt
        ? dateFormat.format(announcement.cancelledAt)
        : "Not cancelled",
    },
    { label: "Created (UTC)", value: dateFormat.format(announcement.createdAt) },
    { label: "Updated (UTC)", value: dateFormat.format(announcement.updatedAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Communication Center / Announcements / Record
          </div>
          <h1>{title}</h1>
          <p>Recipient identities are not included; only the selected audience and recipient count are shown.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/communication/announcements">
          <ArrowLeft size={16} /> Back to announcements
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Announcement record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={announcement.id} title={title} />
      </article>
    </div>
  );
}
