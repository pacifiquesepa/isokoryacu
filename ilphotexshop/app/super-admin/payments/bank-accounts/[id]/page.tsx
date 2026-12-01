import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminPaymentAccountDetail } from "@/lib/data-access/super-admin-payment-accounts";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeZone: "UTC",
});

export default async function SuperAdminPaymentAccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const account = await getSuperAdminPaymentAccountDetail(parsedId.data);
  if (!account) notFound();

  const accountType = account.type === "bank" ? "Bank" : "Mobile money";
  const title = `${accountType} account · ${account.provider}`;
  const maskedNumber = `****${account.accountNumber.slice(-4)}`;
  const fields = [
    { label: "Account ID", value: account.id },
    { label: "Type", value: accountType },
    { label: "Provider", value: account.provider },
    { label: "Account name", value: account.accountName },
    { label: "Account number", value: maskedNumber },
    { label: "Currency", value: account.currency },
    { label: "Status", value: account.isActive ? "Active" : "Inactive" },
    { label: "Created", value: dateFormat.format(account.createdAt) },
    { label: "Last updated", value: dateFormat.format(account.updatedAt) },
    {
      label: "Export privacy",
      value: "The full account number is intentionally excluded from PDF and sharing exports.",
    },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Payment Management / Accounts / Record
          </div>
          <h1>{title}</h1>
          <p>Configured customer payment destination details.</p>
        </div>
        <Link
          className="super-admin-back-action"
          href={`/super-admin/payments/bank-accounts?type=${account.type}`}
        >
          <ArrowLeft size={16} /> Back to accounts
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Payment account record</span>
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
          recordId={account.id}
          title={title}
        />
      </article>
    </div>
  );
}
