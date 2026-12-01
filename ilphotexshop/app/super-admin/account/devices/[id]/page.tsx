import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import SecurityRecordActionButton from "@/components/super-admin/security-record-action";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import { getAccountSecuritySession } from "@/lib/data-access/super-admin-security";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "My security session | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function AccountSecuritySessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireSuperAdminPageUser("/super-admin/account/devices");
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const session = await getAccountSecuritySession(user.id, parsedId.data);
  if (!session) notFound();
  const active = !session.isRevoked && session.expiresAt > new Date();
  const title = "My security session";
  const fields = [
    { label: "Session record ID", value: session.id },
    { label: "Device", value: session.deviceName ?? "Unknown device" },
    { label: "IP address", value: session.ipAddress },
    {
      label: "Status",
      value: active ? "Active" : session.isRevoked ? "Revoked" : "Expired",
    },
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
            Profile &amp; Account / Devices &amp; Sessions / Record
          </div>
          <h1>{title}</h1>
          <p>Only sessions belonging to your signed-in Super Admin account can be opened here.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/account/devices">
          <ArrowLeft size={16} /> Back to my sessions
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Account session record</span>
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
        <div className="super-admin-security-actions">
          {active && (
            <SecurityRecordActionButton
              action={{
                label: "Revoke",
                endpoint: `/api/security/sessions/${encodeURIComponent(session.id)}`,
                method: "DELETE",
              }}
            />
          )}
        </div>
        <SuperAdminRecordActions fields={fields} recordId={session.id} title={title} />
      </article>
    </div>
  );
}
