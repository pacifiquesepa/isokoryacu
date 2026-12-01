import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSecurityDeviceDetail } from "@/lib/data-access/super-admin-security";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Security device | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function SecurityDeviceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading device…</div>}>
      <SecurityDeviceDetailContent params={params} />
    </Suspense>
  );
}

async function SecurityDeviceDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const device = await getSecurityDeviceDetail(parsedId.data);
  if (!device) notFound();
  const title = "Security device";
  const fields = [
    { label: "Device record ID", value: device.id },
    { label: "Account", value: device.user.name ?? "Unknown account" },
    { label: "Account email", value: device.user.email },
    { label: "Account role", value: device.user.role.replace("_", " ") },
    { label: "Device label", value: device.deviceName },
    { label: "Last IP address", value: device.lastIpAddress },
    { label: "Trusted label", value: device.trusted ? "Trusted" : "Not trusted" },
    { label: "Sign-in blocked", value: device.blocked ? "Yes" : "No" },
    { label: "Created (UTC)", value: dateFormat.format(device.createdAt) },
    { label: "Last seen (UTC)", value: dateFormat.format(device.lastSeenAt) },
    { label: "Updated (UTC)", value: dateFormat.format(device.updatedAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Security &amp; Audit / Device Management / Record
          </div>
          <h1>{title}</h1>
          <p>The user-agent fingerprint is deliberately excluded from this record.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/security/device-management">
          <ArrowLeft size={16} /> Back to devices
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Security device record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={device.id} title={title} />
      </article>
    </div>
  );
}
