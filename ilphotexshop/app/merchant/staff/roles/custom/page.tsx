import type { Metadata } from "next";
import Link from "next/link";
import MerchantCustomRoleManager from "@/components/merchant/custom-role-manager";
import {
  getAuthenticatedUser,
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Custom Role Builder | Merchant portal" };

export default async function MerchantCustomRoleBuilderPage() {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  const actor = await getAuthenticatedUser();
  const permissions = actor
    ? await getMerchantWorkspacePermissions(actor.id)
    : null;
  const data = await prisma.merchantCustomRole.findMany({
    where: { merchantId: merchant.id },
    select: {
      id: true,
      name: true,
      permissions: true,
      _count: { select: { assignments: true, invitations: { where: { status: "pending" } } } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  return (
    <div className="merchant-page merchant-staff-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Staff / Custom Role Builder</div>
          <h1>Custom Role Builder</h1>
          <p>Create workspace roles with only the permissions your team needs.</p>
        </div>
        <Link className="merchant-secondary-action" href="/merchant/staff/roles">
          Roles &amp; Permissions
        </Link>
      </div>
      {permissions ? (
        <MerchantCustomRoleManager
          grantablePermissions={permissions.permissions}
          roles={data}
        />
      ) : (
        <div className="merchant-empty-state">Your staff permissions could not be loaded.</div>
      )}
    </div>
  );
}
