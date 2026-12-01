import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminSmsCampaignDetail } from "@/lib/data-access/super-admin-communication";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SmsCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const campaign = await getSuperAdminSmsCampaignDetail(parsedId.data);
  if (!campaign) notFound();

  const title = `SMS campaign · ${campaign.name}`;
  const fields = [
    { label: "Campaign ID", value: campaign.id },
    { label: "Name", value: campaign.name },
    { label: "Message", value: campaign.message },
    { label: "Audience", value: campaign.audience },
    { label: "Recipient count", value: campaign.recipientCount.toLocaleString("en-RW") },
    { label: "Status", value: campaign.status },
    {
      label: "Scheduled",
      value: campaign.scheduledAt ? dateFormat.format(campaign.scheduledAt) : "Not scheduled",
    },
    { label: "Sent", value: campaign.sentAt ? dateFormat.format(campaign.sentAt) : "Not sent" },
    {
      label: "Cancelled",
      value: campaign.cancelledAt
        ? dateFormat.format(campaign.cancelledAt)
        : "Not cancelled",
    },
    { label: "Created by user ID", value: campaign.createdById },
    { label: "Created", value: dateFormat.format(campaign.createdAt) },
    { label: "Last updated", value: dateFormat.format(campaign.updatedAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Communication Center / SMS Campaigns / Record
          </div>
          <h1>{title}</h1>
          <p>Campaign content and delivery status as currently recorded.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/communication/sms-campaigns">
          <ArrowLeft size={16} /> Back to SMS campaigns
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · SMS campaign record</span>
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
        <SuperAdminRecordActions fields={fields} recordId={campaign.id} title={title} />
      </article>
    </div>
  );
}
