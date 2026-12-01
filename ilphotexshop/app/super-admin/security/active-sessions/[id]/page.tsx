import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSecuritySessionDetail } from "@/lib/data-access/super-admin-security";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Security session | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function SecuritySessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading session…</div>}>
      <SecuritySessionDetailContent params={params} />
    </Suspense>
  );
}

async function SecuritySessionDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const session = await getSecuritySessionDetail(parsedId.data);
  if (!session) notFound();
  const status = !session.isRevoked && session.expiresAt > new Date()
    ? "Active"
    : session.isRevoked
      ? "Revoked"
      : "Expired";
  const title = "Security session";
  const fields = [
    { label: "Session record ID", value: session.id },
    { label: "Account", value: session.user.name ?? "Unknown account" },
    { label: "Account email", value: session.user.email },
    { label: "Account role", value: session.user.role.replace("_", " ") },
    { label: "IP address", value: session.ipAddress },
    { label: "Device", value: session.deviceName ?? "Unknown device" },
    { label: "Status", value: status },
    { label: "Created (UTC)", value: dateFormat.format(session.createdAt) },
    { label: "Last seen (UTC)", value: dateFormat.format(session.lastSeenAt) },
    { label: "Expires (UTC)", value: dateFormat.format(session.expiresAt) },
    {
      label: "Revoked (UTC)",
      value: session.revokedAt ? dateFormat.format(session.revokedAt) : "Not revoked",
    },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Security &amp; Audit / Active Sessions / Record
          </div>
          <h1>{title}</h1>
          <p>Session metadata only; authentication tokens are never displayed or exported.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/security/active-sessions">
          <ArrowLeft size={16} /> Back to sessions
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Security session record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={session.id} title={title} />
      </article>
    </div>
  );
}
