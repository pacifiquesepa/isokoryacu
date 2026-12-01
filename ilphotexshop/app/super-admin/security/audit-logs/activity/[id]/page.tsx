import Image from "next/image";
import { notFound } from "next/navigation";
import { userIdSchema } from "@/lib/validation/users";
import { getSuperAdminActivityAuditDetail } from "@/lib/data-access/super-admin-audit";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SuperAdminActivityAuditDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const isStaffAudit = id.startsWith("staff:");
  const parsedId = userIdSchema.safeParse(
    isStaffAudit ? id.slice("staff:".length) : id,
  );
  if (!parsedId.success) notFound();

  const entry = await getSuperAdminActivityAuditDetail(
    isStaffAudit ? `staff:${parsedId.data}` : parsedId.data,
  );
  if (!entry) notFound();
  const title = `${entry.module} · ${entry.action}`;
  const fields = [
    { label: "Audit entry ID", value: entry.id },
    { label: "Module", value: entry.module },
    { label: "Action", value: entry.action },
    { label: "Affected record", value: entry.subject },
    { label: "Merchant", value: entry.merchant },
    { label: "Actor", value: entry.actorName },
    { label: "Actor email", value: entry.actorEmail },
    ...(entry.entityType !== null
      ? [
          { label: "Entity type", value: entry.entityType },
          { label: "Entity ID", value: entry.entityId },
        ]
      : [
          { label: "Target account", value: entry.subject },
          { label: "Action result", value: entry.success ? "Succeeded" : "Failed" },
        ]),
    { label: "Details", value: entry.detail },
    { label: "Occurred at (UTC)", value: dateFormat.format(entry.createdAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Security / Audit logs / Activity entry
          </div>
          <h1>{title}</h1>
          <p>Audit details are restricted to authenticated super administrators.</p>
        </div>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Security activity record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={entry.id} title={title} />
      </article>
    </div>
  );
}
