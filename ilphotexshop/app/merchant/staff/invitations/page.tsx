import type { Metadata } from "next";
import Link from "next/link";
import { MailPlus } from "lucide-react";
import {
  getAuthenticatedUser,
  getMerchantWorkspacePermissions,
  requireMerchantWorkspacePermission,
  requireMerchantPageUser,
} from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import CancelStaffInvitation from "@/components/merchant/cancel-staff-invitation";
import CreateStaffInvitation from "@/components/merchant/create-staff-invitation";
import MerchantTableExportActions, {
  type MerchantTableExportRecord,
} from "@/components/merchant/merchant-table-export-actions";
import { isMerchantPermission } from "@/lib/merchant-permissions";

export const metadata: Metadata = { title: "Staff Invitations | Merchant portal" };
const dateFormat = new Intl.DateTimeFormat("en-RW", { dateStyle: "medium", timeZone: "UTC" });

export default async function MerchantStaffInvitationsPage() {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  const actor = await getAuthenticatedUser();
  const permissions = actor
    ? await getMerchantWorkspacePermissions(actor.id)
    : null;
  await prisma.staffInvitation.updateMany({
    where: { merchantId: merchant.id, status: "pending", expiresAt: { lt: new Date() } },
    data: { status: "expired" },
  });
  const invitations = await prisma.staffInvitation.findMany({
    where: { merchantId: merchant.id },
    select: { id: true, name: true, email: true, merchantRole: true, customRole: { select: { name: true } }, status: true, expiresAt: true, createdAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  const customRoles = await prisma.merchantCustomRole.findMany({
    where: { merchantId: merchant.id },
    select: { id: true, name: true, permissions: true },
    orderBy: { name: "asc" },
  });
  const assignableCustomRoles = customRoles.filter((role) =>
    permissions?.isOwner || Boolean(permissions && role.permissions.every((permission) =>
      isMerchantPermission(permission) && permissions.permissions.includes(permission),
    )),
  );
  const exportRecords: MerchantTableExportRecord[] = invitations.map(
    (invitation) => ({
      title: invitation.name,
      fields: [
        { label: "Email", value: invitation.email },
        { label: "Role", value: invitation.customRole?.name ?? invitation.merchantRole ?? "—" },
        { label: "Status", value: invitation.status },
        { label: "Expires", value: dateFormat.format(invitation.expiresAt) },
        { label: "Created", value: dateFormat.format(invitation.createdAt) },
      ],
    }),
  );
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div><div className="merchant-breadcrumb">Workspace / Staff / Invitations</div><h1>Staff Invitations</h1><p>Create, review and cancel secure merchant staff invitations.</p></div>
        <Link className="merchant-primary-action" href="/merchant/staff">Manage staff</Link>
      </div>
      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading">
          <div><h2>Create invitation</h2><p>Creates a 7-day, single-use staff acceptance link.</p></div>
        </div>
        <CreateStaffInvitation canAssignOwner={permissions?.isOwner ?? false} customRoles={assignableCustomRoles} />
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        {invitations.length ? (
          <>
            <MerchantTableExportActions
              records={exportRecords}
              title="Staff invitations"
            />
            <div className="merchant-table-wrap">
              <table className="merchant-table">
                <thead><tr><th>Invitee</th><th>Role</th><th>Status</th><th>Expires</th><th>Created</th><th>Action</th></tr></thead>
                <tbody>
                  {invitations.map((invitation) => (
                    <tr key={invitation.id}>
                      <td><strong>{invitation.name}</strong><small>{invitation.email}</small></td>
                      <td>{invitation.customRole?.name ?? invitation.merchantRole ?? "—"}</td>
                      <td><span className={`merchant-status is-${invitation.status}`}>{invitation.status}</span></td>
                      <td>{dateFormat.format(invitation.expiresAt)}</td>
                      <td>{dateFormat.format(invitation.createdAt)}</td>
                      <td>{invitation.status === "pending" ? <CancelStaffInvitation id={invitation.id} /> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="merchant-empty-state"><MailPlus size={28} /><strong>No invitations</strong><span>Merchant staff invitations will appear here.</span></div>
        )}
      </section>
    </div>
  );
}
