import type { Metadata } from "next";
import Link from "next/link";
import { MailPlus } from "lucide-react";
import CancelStaffInvitation from "@/components/merchant/cancel-staff-invitation";
import MerchantTableExportActions, {
  type MerchantTableExportRecord,
} from "@/components/merchant/merchant-table-export-actions";
import ResendStaffInvitation from "@/components/merchant/resend-staff-invitation";
import { requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import { getMerchantStaffRoleLabel } from "@/lib/merchant-permissions";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Pending Invitations | Merchant portal" };
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function MerchantStaffInvitationsPage() {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  await prisma.staffInvitation.updateMany({
    where: { merchantId: merchant.id, status: "pending", expiresAt: { lt: new Date() } },
    data: { status: "expired" },
  });
  const invitations = await prisma.staffInvitation.findMany({
    where: { merchantId: merchant.id, status: { in: ["pending", "expired"] } },
    select: {
      id: true,
      name: true,
      email: true,
      merchantRole: true,
      customRole: { select: { name: true } },
      status: true,
      expiresAt: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  const exportRecords: MerchantTableExportRecord[] = invitations.map((invitation) => ({
    title: invitation.name,
    fields: [
      { label: "Email", value: invitation.email },
      {
        label: "Role",
        value: invitation.customRole?.name ??
          (invitation.merchantRole ? getMerchantStaffRoleLabel(invitation.merchantRole) : "—"),
      },
      { label: "Status", value: invitation.status },
      { label: "Expires (UTC)", value: dateFormat.format(invitation.expiresAt) },
      { label: "Created (UTC)", value: dateFormat.format(invitation.createdAt) },
    ],
  }));

  return (
    <div className="merchant-page merchant-staff-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Staff / Pending Invitations</div>
          <h1>Pending Invitations</h1>
          <p>Review and resend invitations that are pending or have expired.</p>
        </div>
        <Link className="merchant-primary-action" href="/merchant/staff/invitations/new">
          Invite Staff
        </Link>
      </div>
      {invitations.length ? (
        <section className="merchant-panel merchant-dashboard-section">
          <MerchantTableExportActions records={exportRecords} title="Staff invitations" />
          <div
            aria-label="Pending staff invitations"
            className="merchant-table-wrap merchant-staff-invitation-table"
            role="region"
            tabIndex={0}
          >
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Invitee</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Expires (UTC)</th>
                  <th scope="col">Created (UTC)</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((invitation) => (
                  <tr key={invitation.id}>
                    <td><strong>{invitation.name}</strong><small>{invitation.email}</small></td>
                    <td>
                      {invitation.customRole?.name ??
                        (invitation.merchantRole
                          ? getMerchantStaffRoleLabel(invitation.merchantRole)
                          : "—")}
                    </td>
                    <td><span className={`merchant-status is-${invitation.status}`}>{invitation.status}</span></td>
                    <td>{dateFormat.format(invitation.expiresAt)}</td>
                    <td>{dateFormat.format(invitation.createdAt)}</td>
                    <td>
                      <div className="merchant-invitation-actions">
                        <ResendStaffInvitation id={invitation.id} />
                        {invitation.status === "pending" && (
                          <CancelStaffInvitation id={invitation.id} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="merchant-empty-state">
          <MailPlus aria-hidden="true" size={28} />
          <strong>No pending invitations</strong>
          <span>Create an invitation to add staff to your merchant workspace.</span>
          <Link className="merchant-primary-action" href="/merchant/staff/invitations/new">
            Invite Staff
          </Link>
        </div>
      )}
    </div>
  );
}
