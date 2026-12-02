import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedUser, getMerchantWorkspacePermissions, requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import CreateStaffInvitation from "@/components/merchant/create-staff-invitation";
import { isMerchantPermission } from "@/lib/merchant-permissions";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Invite Staff | Merchant portal" };

export default async function InviteStaffPage() {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  const actor = await getAuthenticatedUser();
  const permissions = actor ? await getMerchantWorkspacePermissions(actor.id) : null;
  const customRoles = await prisma.merchantCustomRole.findMany({
    where: { merchantId: merchant.id },
    select: { id: true, name: true, permissions: true },
    orderBy: { name: "asc" },
  });
  const assignableCustomRoles = customRoles.filter((role) =>
    permissions?.isOwner ||
    Boolean(permissions && role.permissions.every((permission) =>
      isMerchantPermission(permission) && permissions.permissions.includes(permission),
    )),
  );

  return (
    <div className="merchant-page merchant-staff-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Staff / Invite Staff</div>
          <h1>Invite Staff</h1>
          <p>Send a secure, single-use invitation link that expires after seven days.</p>
        </div>
        <Link className="merchant-secondary-action" href="/merchant/staff/invitations">
          Pending Invitations
        </Link>
      </div>
      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading">
          <div><h2>New invitation</h2><p>The invited person sets their own password.</p></div>
        </div>
        <CreateStaffInvitation
          canAssignOwner={permissions?.isOwner ?? false}
          customRoles={assignableCustomRoles}
          grantablePermissions={permissions?.permissions ?? []}
        />
      </section>
    </div>
  );
}
