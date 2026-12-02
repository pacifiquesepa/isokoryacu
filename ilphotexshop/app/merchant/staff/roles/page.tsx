import type { Metadata } from "next";
import Link from "next/link";
import {
  getMerchantStaffRoleLabel,
  getMerchantStaffRolePermissions,
  MERCHANT_PERMISSION_LABELS,
  MERCHANT_STAFF_ROLE_PRESETS,
} from "@/lib/merchant-permissions";
import { requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Roles & Permissions | Merchant portal" };

export default async function MerchantStaffRolesPage() {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  const customRoles = await prisma.merchantCustomRole.findMany({
    where: { merchantId: merchant.id },
    select: {
      id: true,
      name: true,
      permissions: true,
      _count: { select: { assignments: true, invitations: { where: { status: "pending" } } } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 100,
  });

  return (
    <div className="merchant-page merchant-staff-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Staff / Roles &amp; Permissions</div>
          <h1>Roles &amp; Permissions</h1>
          <p>Review the standard staff roles and their least-privilege workspace access.</p>
        </div>
        <Link className="merchant-primary-action" href="/merchant/staff/roles/custom">
          Custom Role Builder
        </Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div><h2>Standard roles</h2><p>Financial actions that move money remain restricted to authorized owners and administrators.</p></div>
        </div>
        <div className="merchant-table-wrap">
          <table className="merchant-table">
            <thead>
              <tr><th scope="col">Role</th><th scope="col">Permissions</th></tr>
            </thead>
            <tbody>
              {MERCHANT_STAFF_ROLE_PRESETS.map((preset) => (
                <tr key={preset.role}>
                  <td>{getMerchantStaffRoleLabel(preset.role)}</td>
                  <td>
                    {(getMerchantStaffRolePermissions(preset.role) ?? [])
                      .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
                      .join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div><h2>Custom roles</h2><p>Custom roles are limited to permissions the assigning staff member is allowed to grant.</p></div>
        </div>
        {customRoles.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr><th scope="col">Role</th><th scope="col">Permissions</th><th scope="col">Assigned</th><th scope="col">Pending invitations</th></tr>
              </thead>
              <tbody>
                {customRoles.map((role) => (
                  <tr key={role.id}>
                    <td>{role.name}</td>
                    <td>{role.permissions
                      .filter((permission): permission is keyof typeof MERCHANT_PERMISSION_LABELS =>
                        permission in MERCHANT_PERMISSION_LABELS,
                      )
                      .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
                      .join(", ") || "None"}</td>
                    <td>{role._count.assignments}</td>
                    <td>{role._count.invitations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No custom roles have been created.</div>
        )}
      </section>
    </div>
  );
}
