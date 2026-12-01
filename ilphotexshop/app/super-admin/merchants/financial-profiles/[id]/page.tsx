import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminMerchantFinancialProfile } from "@/lib/data-access/super-admin-merchant-management";

export const metadata: Metadata = {
  title: "Payout Profile Details | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function MerchantFinancialProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getSuperAdminMerchantFinancialProfile(id);
  if (!profile) notFound();

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Merchant Management / Financial Profiles
          </div>
          <h1>{profile.title}</h1>
          <p>{profile.subtitle}</p>
        </div>
        <Link
          className="super-admin-back-action"
          href="/super-admin/merchants/merchant-financial-profiles"
        >
          <ArrowLeft size={16} />
          Financial profiles
        </Link>
      </div>

      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Protected payout profile</span>
          </div>
        </header>
        <dl className="super-admin-record-fields">
          {profile.fields.map((field) => (
            <div className="super-admin-record-field" key={field.label}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
        <SuperAdminRecordActions
          fields={profile.fields}
          recordId={profile.id}
          title={profile.title}
        />
      </article>
    </div>
  );
}
