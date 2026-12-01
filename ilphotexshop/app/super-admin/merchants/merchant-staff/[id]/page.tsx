import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { getMerchantStaffAssignmentDetail } from "@/lib/data-access/super-admin-merchant-management";
import { userIdSchema } from "@/lib/validation/users";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "long",
  timeZone: "UTC",
});

export default async function MerchantStaffAssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const assignment = await getMerchantStaffAssignmentDetail(parsedId.data);
  if (!assignment) notFound();

  const permissions = [
    assignment.canManageProducts ? "Manage products" : null,
    assignment.canManageOrders ? "Manage orders" : null,
    assignment.canManageStaff ? "Manage staff" : null,
    assignment.canManageFinancialProfile ? "Manage financial profile" : null,
    ...(assignment.customRole?.permissions ?? []),
  ].filter(Boolean);
  const title = `Staff assignment · ${assignment.user.name}`;
  const fields = [
    { label: "Assignment ID", value: assignment.id },
    { label: "Staff member", value: assignment.user.name },
    { label: "Staff email", value: assignment.user.email },
    { label: "User account status", value: assignment.user.isActive ? "Active" : "Inactive" },
    { label: "Merchant", value: assignment.merchant.name },
    { label: "Merchant email", value: assignment.merchant.email },
    { label: "Merchant ID", value: assignment.merchant.id },
    { label: "Role", value: assignment.role },
    { label: "Custom role", value: assignment.customRole?.name ?? "None" },
    { label: "Permissions", value: permissions.join(", ") || "None" },
    { label: "Assignment status", value: assignment.status },
    { label: "Created", value: dateFormat.format(assignment.createdAt) },
    { label: "Last updated", value: dateFormat.format(assignment.updatedAt) },
  ];

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-record-detail-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Merchant Management / Staff / Assignment
          </div>
          <h1>{title}</h1>
          <p>Merchant workspace assignment and its active permissions.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/merchants/merchant-staff">
          <ArrowLeft size={16} /> Back to staff
        </Link>
      </div>
      <article className="super-admin-panel super-admin-record-detail-panel">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Merchant staff assignment</span>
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
          recordId={assignment.id}
          title={title}
        />
      </article>
    </div>
  );
}
