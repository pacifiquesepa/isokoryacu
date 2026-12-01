import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminSecurityPolicyDetail } from "@/lib/data-access/super-admin-security-policies";
import { userIdSchema } from "@/lib/validation/users";

export const metadata: Metadata = {
  title: "Access policy | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default function SecurityPolicyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading policy…</div>}>
      <SecurityPolicyDetailContent params={params} />
    </Suspense>
  );
}

async function SecurityPolicyDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const policy = await getSuperAdminSecurityPolicyDetail(parsedId.data);
  if (!policy) notFound();
  const fields = [
    { label: "Policy ID", value: policy.id },
    { label: "Policy", value: policy.name },
    { label: "Effective value", value: policy.value },
    { label: "Enforcement", value: policy.source },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Security &amp; Audit / Policies / Effective rule
          </div>
          <h1>{policy.name}</h1>
          <p>Current effective application policy; this is not a historical configuration version.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/security/password-access-policies">
          <ArrowLeft size={16} /> Back to policies
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Effective access policy</span>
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
          fields={fields}
          recordId={policy.id}
          title={policy.name}
        />
      </article>
    </div>
  );
}
