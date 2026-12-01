import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminBackupRunDetail } from "@/lib/data-access/super-admin-monitoring-records";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Backup run record | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

function formatBytes(bytes: bigint | null) {
  if (bytes === null) return "Not reported";
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return "Not reported";
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let formatted = value / 1024;
  let unit = 0;
  while (formatted >= 1024 && unit < units.length - 1) {
    formatted /= 1024;
    unit += 1;
  }
  return `${formatted.toFixed(formatted >= 10 ? 0 : 1)} ${units[unit]}`;
}

export default function BackupRunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading backup record…</div>}>
      <BackupRunDetailContent params={params} />
    </Suspense>
  );
}

async function BackupRunDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const run = await getSuperAdminBackupRunDetail(parsedId.data);
  if (!run) notFound();
  const title = "Database backup run";
  const completed = run.completedAt ? dateFormat.format(run.completedAt) : "Still running";
  const fields = [
    { label: "Backup run ID", value: run.id },
    { label: "Status", value: run.status },
    { label: "Provider", value: run.provider },
    { label: "Trigger", value: run.trigger },
    { label: "Size", value: formatBytes(run.sizeBytes) },
    { label: "Started (UTC)", value: dateFormat.format(run.startedAt) },
    { label: "Completed (UTC)", value: completed },
    { label: "Provider reference", value: run.reference ?? "Not reported" },
    { label: "Provider error", value: run.error ?? "None recorded" },
  ];
  const exportFields = fields.filter(
    ({ label }) => label !== "Provider reference" && label !== "Provider error",
  );

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Backup History / Record
          </div>
          <h1>{title}</h1>
          <p>Provider references and raw errors are visible only here and are excluded from PDF exports.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/monitoring/backup-history">
          <ArrowLeft size={16} /> Back to backup history
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Database backup run</span>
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
          recordId={run.id}
          title={title}
        />
      </article>
    </div>
  );
}
