import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getSuperAdminStaffInvitationDetail } from "@/lib/data-access/super-admin-user-management";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeZone: "UTC",
});

export default async function StaffInvitationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const invitation = await getSuperAdminStaffInvitationDetail(parsedId.data);
  if (!invitation) notFound();

  const title = `Staff invitation · ${invitation.name}`;
  const fields = [
    { label: "Invitation ID", value: invitation.id },
    { label: "Invitee", value: invitation.name },
    { label: "Invitee email", value: invitation.email },
    { label: "Role", value: invitation.role.replace("_", " ") },
    { label: "Status", value: invitation.status },
    { label: "Invited by", value: invitation.invitedBy.name },
    { label: "Inviter email", value: invitation.invitedBy.email },
    { label: "Custom role", value: invitation.customRole?.name ?? "None" },
    { label: "Created", value: dateFormat.format(invitation.createdAt) },
    { label: "Expires", value: dateFormat.format(invitation.expiresAt) },
    {
      label: "Accepted",
      value: invitation.acceptedAt
        ? dateFormat.format(invitation.acceptedAt)
        : "Not accepted",
    },
    {
      label: "Accepted by",
      value: invitation.acceptedBy
        ? `${invitation.acceptedBy.name} · ${invitation.acceptedBy.email}`
        : "Not accepted",
    },
    {
      label: "Cancelled",
      value: invitation.cancelledAt
        ? dateFormat.format(invitation.cancelledAt)
        : "Not cancelled",
    },
    {
      label: "Invitation token",
      value: "Secret token is excluded from this record and all exports.",
    },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / User Management / Invitations / Record
          </div>
          <h1>{title}</h1>
          <p>Staff invitation details without exposing its secret acceptance token.</p>
        </div>
        <Link
          className="super-admin-back-action"
          href="/super-admin/users/pending-invitations"
        >
          <ArrowLeft size={16} /> Back to invitations
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Staff invitation record</span>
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
          recordId={invitation.id}
          title={title}
        />
      </article>
    </div>
  );
}
