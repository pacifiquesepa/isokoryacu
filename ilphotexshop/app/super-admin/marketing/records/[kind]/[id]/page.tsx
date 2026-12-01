import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminMarketingRecordDetail } from "@/lib/data-access/super-admin-marketing";

const listPathByKind: Record<string, string> = {
  campaign: "/super-admin/marketing/discount-campaigns",
  coupon: "/super-admin/marketing/coupons-discount-codes",
  banner: "/super-admin/marketing/homepage-banners",
};

export default async function MarketingRecordDetailPage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind, id } = await params;
  const listPath = listPathByKind[kind];
  if (!listPath) notFound();

  const record = await getSuperAdminMarketingRecordDetail(kind, id);
  if (!record) notFound();

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / Marketing &amp; Promotions / Record</div>
          <h1>{record.title}</h1>
          <p>Marketing record details as currently stored.</p>
        </div>
        <Link className="super-admin-back-action" href={listPath}>
          <ArrowLeft size={16} /> Back to records
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Marketing record</span>
          </div>
        </header>
        <dl className="super-admin-record-fields">
          {record.fields.map((field) => (
            <div className="super-admin-record-field" key={field.label}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
        <SuperAdminRecordActions
          fields={record.fields}
          recordId={record.id}
          title={record.title}
        />
      </article>
    </div>
  );
}
