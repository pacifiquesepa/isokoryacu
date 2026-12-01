import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminApplicationErrorDetail } from "@/lib/data-access/super-admin-monitoring-records";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Application error record | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function ApplicationErrorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading error record…</div>}>
      <ApplicationErrorDetailContent params={params} />
    </Suspense>
  );
}

async function ApplicationErrorDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const record = await getSuperAdminApplicationErrorDetail(parsedId.data);
  if (!record) notFound();
  const title = "Application error";
  const fields = [
    { label: "Error record ID", value: record.id },
    { label: "Level", value: record.level },
    { label: "Source", value: record.source },
    { label: "Message", value: record.message },
    { label: "Recorded (UTC)", value: dateFormat.format(record.createdAt) },
  ];
  const exportFields = [
    { label: "Error record ID", value: record.id },
    { label: "Level", value: record.level },
    { label: "Source", value: record.source },
    {
      label: "Message",
      value: "Omitted from PDF because log messages may contain sensitive details.",
    },
    { label: "Recorded (UTC)", value: dateFormat.format(record.createdAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Application Errors / Record
          </div>
          <h1>{title}</h1>
          <p>Structured error detail is withheld; message text is omitted from exported PDFs.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/monitoring/application-errors">
          <ArrowLeft size={16} /> Back to application errors
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Application error record</span>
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
          fields={exportFields}
          recordId={record.id}
          title={title}
        />
      </article>
    </div>
  );
}
