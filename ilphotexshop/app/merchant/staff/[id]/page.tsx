import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import {
  getMerchantStaffRoleLabel,
  MERCHANT_PERMISSION_LABELS,
  isMerchantPermission,
} from "@/lib/merchant-permissions";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Staff details | Merchant portal" };

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function MerchantStaffDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  const { id } = await params;
  const staff = await prisma.merchantStaff.findFirst({
    where: { id, merchantId: merchant.id },
    select: {
      id: true,
      role: true,
      status: true,
      canManageProducts: true,
      canManageOrders: true,
      canManageStaff: true,
      canManageFinancialProfile: true,
      customRole: {
        select: { id: true, name: true, permissions: true },
      },
      user: {
        select: { id: true, name: true, email: true, isActive: true },
      },
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!staff) notFound();

  const roleName = staff.customRole?.name ?? getMerchantStaffRoleLabel(staff.role);
  const permissions = staff.customRole
    ? staff.customRole.permissions
        .filter(isMerchantPermission)
        .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
    : [
        staff.canManageProducts ? "Manage products" : null,
        staff.canManageOrders ? "Manage orders" : null,
        staff.canManageStaff ? "Manage staff" : null,
        staff.canManageFinancialProfile ? "Manage financial profile" : null,
      ].filter((permission): permission is string => Boolean(permission));

  const fields = [
    { label: "Staff ID", value: staff.id },
    { label: "Name", value: staff.user.name },
    { label: "Email", value: staff.user.email },
    { label: "Role", value: roleName },
    { label: "Status", value: staff.status },
    { label: "Account status", value: staff.user.isActive ? "Active" : "Inactive" },
    { label: "Permissions", value: permissions.join(", ") || "None" },
    { label: "Assigned", value: dateFormat.format(staff.createdAt) },
    { label: "Last updated", value: dateFormat.format(staff.updatedAt) },
  ];

  return (
    <div className="merchant-page">
      <div className="merchant-record-heading">
        <div>
          <div className="merchant-breadcrumb">
            <Link href="/merchant/staff">Staff Management</Link> / Staff details
          </div>
          <h1>{staff.user.name}</h1>
          <p>{staff.user.email}</p>
        </div>
        <span className={`merchant-status is-${staff.status}`}>
          {staff.status}
        </span>
      </div>
      <section className="merchant-panel merchant-record-detail">
        <div className="merchant-record-brand">
          <Image
            alt=""
            height={38}
            src="/ilphotox-shop-logo.png"
            width={38}
          />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Authorized staff record</span>
          </div>
        </div>
        <dl className="merchant-detail-list">
          {fields.map((field) => (
            <div key={field.label}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
        <div className="merchant-record-export">
          <h2>Record actions</h2>
          <p>Download or share an official copy of this staff record.</p>
          <SuperAdminRecordActions
            fields={fields}
            recordId={staff.id}
            title={`Staff - ${staff.user.name}`}
          />
        </div>
      </section>
    </div>
  );
}
