import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSecurityLoginEventDetail } from "@/lib/data-access/super-admin-security";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Login event | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function LoginEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading login event…</div>}>
      <LoginEventDetailContent params={params} />
    </Suspense>
  );
}

async function LoginEventDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const event = await getSecurityLoginEventDetail(parsedId.data);
  if (!event) notFound();
  const title = "Authentication event";
  const fields = [
    { label: "Event ID", value: event.id },
    { label: "Account email", value: event.email },
    { label: "Account name", value: event.user?.name ?? "Unknown account" },
    { label: "Account role", value: event.user?.role.replaceAll("_", " ") ?? "No linked account" },
    { label: "Outcome", value: event.outcome },
    { label: "Reason", value: event.reason ?? "No reason recorded" },
    { label: "IP address", value: event.ipAddress },
    { label: "Device label", value: event.deviceName ?? "Unknown device" },
    { label: "Recorded (UTC)", value: dateFormat.format(event.createdAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Security &amp; Audit / Login History / Event
          </div>
          <h1>{title}</h1>
          <p>Raw user-agent strings and authentication secrets are not collected for this export.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/security/login-history">
          <ArrowLeft size={16} /> Back to login history
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Authentication event</span>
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
        <SuperAdminRecordActions fields={fields} recordId={event.id} title={title} />
      </article>
    </div>
  );
}
