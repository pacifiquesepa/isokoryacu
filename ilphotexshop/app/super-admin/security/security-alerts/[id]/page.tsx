import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSecurityAlertDetail } from "@/lib/data-access/super-admin-security";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Security alert | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function SecurityAlertDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading security alert…</div>}>
      <SecurityAlertDetailContent params={params} />
    </Suspense>
  );
}

async function SecurityAlertDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const alert = await getSecurityAlertDetail(parsedId.data);
  if (!alert) notFound();
  const title = alert.title;
  const fields = [
    { label: "Alert ID", value: alert.id },
    { label: "Title", value: alert.title },
    { label: "Description", value: alert.description },
    { label: "Related account", value: alert.user?.name ?? "No linked account" },
    { label: "IP address", value: alert.ipAddress ?? "Not recorded" },
    { label: "Status", value: alert.status },
    { label: "Created (UTC)", value: dateFormat.format(alert.createdAt) },
    { label: "Updated (UTC)", value: dateFormat.format(alert.updatedAt) },
    {
      label: "Resolved (UTC)",
      value: alert.resolvedAt ? dateFormat.format(alert.resolvedAt) : "Not resolved",
    },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Security &amp; Audit / Security Alerts / Record
          </div>
          <h1>Security alert</h1>
          <p>Protected alert details for authenticated Super Admins.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/security/security-alerts">
          <ArrowLeft size={16} /> Back to alerts
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Security alert record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={alert.id} title={title} />
      </article>
    </div>
  );
}
