"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";
import MerchantTableExportActions, {
  type MerchantTableExportRecord,
} from "@/components/merchant/merchant-table-export-actions";
import {
  getMerchantStaffRoleLabel,
  getMerchantStaffRolePermissions,
  isMerchantPermission,
  MERCHANT_PERMISSION_LABELS,
  MERCHANT_STAFF_ROLE_PRESETS,
  legacyMerchantPermissions,
  legacyPermissionFlags,
} from "@/lib/merchant-permissions";
import type { MerchantStaffRole } from "@prisma/client";

type UserOption = { id: string; name: string; email: string };
type CustomRole = { id: string; name: string; permissions: string[]; _count: { assignments: number; invitations: number } };
type StaffRow = {
  id: string;
  role: MerchantStaffRole;
  status: "active" | "inactive";
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageStaff: boolean;
  canManageFinancialProfile: boolean;
  customRoleId: string | null;
  customRole: { id: string; name: string; permissions: string[] } | null;
  user: { id: string; name: string; email: string };
};

function isLegacyStaffRole(role: MerchantStaffRole) {
  return ["manager", "operations", "support", "finance"].includes(role);
}

export default function MerchantStaffManager({
  availableUsers,
  rows,
  customRoles,
  grantablePermissions,
  isWorkspaceOwner,
}: {
  availableUsers: UserOption[];
  rows: StaffRow[];
  customRoles: CustomRole[];
  grantablePermissions: string[];
  isWorkspaceOwner: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);
  const assignableRolePresets = MERCHANT_STAFF_ROLE_PRESETS.filter((preset) =>
    (getMerchantStaffRolePermissions(preset.role) ?? []).every((permission) =>
      grantablePermissions.includes(permission),
    ),
  );
  const assignableCustomRoles = customRoles.filter((role) =>
    role.permissions.every((permission) => grantablePermissions.includes(permission)),
  );
  const defaultRole: string =
    assignableRolePresets[0]?.role ??
    (isWorkspaceOwner
      ? "owner"
      : assignableCustomRoles[0]
        ? `custom:${assignableCustomRoles[0].id}`
        : "customer_support");
  const defaultRolePermissions = defaultRole.startsWith("custom:")
    ? null
    : getMerchantStaffRolePermissions(defaultRole as MerchantStaffRole);
  const defaultRoleCustom = defaultRole.startsWith("custom:")
    ? assignableCustomRoles.find((role) => `custom:${role.id}` === defaultRole)
    : null;
  const defaultRoleFlags = defaultRole === "owner"
    ? {
        canManageProducts: true,
        canManageOrders: true,
        canManageStaff: true,
        canManageFinancialProfile: true,
      }
    : defaultRolePermissions
      ? legacyPermissionFlags(defaultRolePermissions)
      : { canManageProducts: false, canManageOrders: false, canManageStaff: false, canManageFinancialProfile: false };
  const hasAssignableRole =
    isWorkspaceOwner ||
    assignableRolePresets.length > 0 ||
    assignableCustomRoles.length > 0;
  const exportRecords: MerchantTableExportRecord[] = rows.map((staff) => ({
    title: staff.user.name,
    fields: [
      { label: "Email", value: staff.user.email },
      { label: "Role", value: staff.customRole?.name ?? getMerchantStaffRoleLabel(staff.role) },
      { label: "Status", value: staff.status },
      {
        label: "Permissions",
        value: staff.customRole
          ? staff.customRole.permissions
              .filter(isMerchantPermission)
              .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
              .join(", ") || "None"
          : [
              staff.canManageProducts ? "Manage products" : null,
              staff.canManageOrders ? "Manage orders" : null,
              staff.canManageStaff ? "Manage staff" : null,
              staff.canManageFinancialProfile ? "Manage financial profile" : null,
            ]
              .filter(Boolean)
              .join(", ") || "None",
      },
    ],
  }));

  function applyRolePreset(
    selectedRole: string,
    form: HTMLFormElement,
  ) {
    const role = selectedRole as MerchantStaffRole;
    const documentedPermissions = getMerchantStaffRolePermissions(role);
    const permissionFieldset = form.querySelector("fieldset");
    if (permissionFieldset instanceof HTMLFieldSetElement) {
      permissionFieldset.disabled =
        selectedRole.startsWith("custom:") || Boolean(documentedPermissions);
    }
    const summary = form.querySelector<HTMLElement>("[data-role-permission-summary]");
    const selectedCustomRole = customRoles.find(
      (customRole) => `custom:${customRole.id}` === selectedRole,
    );
    if (summary) {
      summary.textContent =
        documentedPermissions
          ?.map((permission) => MERCHANT_PERMISSION_LABELS[permission])
          .join(", ") ??
        selectedCustomRole?.permissions
          .filter(isMerchantPermission)
          .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
          .join(", ") ??
        "";
    }
    if (selectedRole.startsWith("custom:")) return;
    const legacyPresets: Partial<
      Record<MerchantStaffRole, [boolean, boolean, boolean, boolean]>
    > = {
      owner: [true, true, true, true],
      manager: [true, true, true, false],
      operations: [true, true, false, false],
      support: [false, false, false, false],
      finance: [false, false, false, true],
    };
    const defaultFlags = {
      canManageProducts: false,
      canManageOrders: false,
      canManageStaff: false,
      canManageFinancialProfile: false,
    };
    const legacyFlags = legacyPresets[role];
    const flags = documentedPermissions
      ? legacyPermissionFlags(documentedPermissions)
      : legacyFlags
        ? {
            canManageProducts: legacyFlags[0],
            canManageOrders: legacyFlags[1],
            canManageStaff: legacyFlags[2],
            canManageFinancialProfile: legacyFlags[3],
          }
        : legacyPermissionFlags(legacyMerchantPermissions(defaultFlags, role));
    for (const [name, checked] of Object.entries(flags)) {
      const input = form.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.checked = checked;
    }
  }

  async function saveAssignment(
    event: FormEvent<HTMLFormElement>,
    existing?: StaffRow,
  ) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const selectedRole = String(formData.get("role"));
    const customRoleId = selectedRole.startsWith("custom:") ? selectedRole.slice(7) : null;
    try {
      const response = await fetch("/api/seller/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: existing?.user.id ?? String(formData.get("userId")),
          role: customRoleId ? "support" : selectedRole,
          customRoleId,
          canManageProducts: !customRoleId && formData.get("canManageProducts") === "on",
          canManageOrders: !customRoleId && formData.get("canManageOrders") === "on",
          canManageStaff: !customRoleId && formData.get("canManageStaff") === "on",
          canManageFinancialProfile:
            !customRoleId && formData.get("canManageFinancialProfile") === "on",
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Staff assignment could not be saved.");
      }
      setNotice(existing ? "Staff permissions updated." : "Staff assignment added.");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Staff assignment could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(staffId: string, status: "active" | "inactive") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/seller/staff/${encodeURIComponent(staffId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Staff status could not be changed.");
      }
      setNotice(status === "active" ? "Staff account activated." : "Staff account suspended.");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Staff status could not be changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="merchant-staff-shortcuts">
        <Link className="merchant-secondary-action" href="/merchant/staff/roles">Roles &amp; Permissions</Link>
        <Link className="merchant-secondary-action" href="/merchant/staff/roles/custom">Custom Role Builder</Link>
        <Link className="merchant-secondary-action" href="/merchant/staff/invitations/new">Invite Staff</Link>
        <Link className="merchant-secondary-action" href="/merchant/staff/activity">Staff Activity History</Link>
      </div>
      {availableUsers.length > 0 && !hasAssignableRole && (
        <p role="status">You do not have a staff role whose permissions you can grant.</p>
      )}
      {availableUsers.length > 0 &&
      hasAssignableRole && (
        <section className="merchant-panel merchant-form-panel">
          <div className="merchant-panel-heading">
            <div>
              <h2>Add staff</h2>
              <p>Assign an existing active account to this shop.</p>
            </div>
          </div>
          <form
            className="merchant-form-grid merchant-staff-form"
            onSubmit={(event) => saveAssignment(event)}
          >
            <label>
              Staff account
              <select name="userId" required>
                <option value="">Choose account</option>
                {availableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} · {user.email}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Role
              <select
                name="role"
                defaultValue={defaultRole}
                onChange={(event) => applyRolePreset(event.target.value, event.currentTarget.form!)}
              >
                {isWorkspaceOwner && <option value="owner">Shop owner</option>}
                {assignableRolePresets.map((preset) => (
                  <option key={preset.role} value={preset.role}>{preset.label}</option>
                ))}
                {assignableCustomRoles.map((role) => <option key={role.id} value={`custom:${role.id}`}>{role.name} (custom)</option>)}
              </select>
            </label>
            <fieldset disabled={Boolean(defaultRolePermissions) || Boolean(defaultRoleCustom)}>
              <legend>Permissions</legend>
              <p data-role-permission-summary>
                {defaultRolePermissions
                  ?.map((permission) => MERCHANT_PERMISSION_LABELS[permission])
                  .join(", ") ??
                  defaultRoleCustom?.permissions
                    .filter(isMerchantPermission)
                    .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
                    .join(", ")}
              </p>
              <label><input defaultChecked={defaultRoleFlags.canManageProducts} name="canManageProducts" type="checkbox" /> Manage products</label>
              <label><input defaultChecked={defaultRoleFlags.canManageOrders} name="canManageOrders" type="checkbox" /> Manage orders</label>
              <label><input defaultChecked={defaultRoleFlags.canManageStaff} name="canManageStaff" type="checkbox" /> Manage staff</label>
              <label><input defaultChecked={defaultRoleFlags.canManageFinancialProfile} name="canManageFinancialProfile" type="checkbox" /> Manage financial profile</label>
            </fieldset>
            <button className="merchant-primary-action" disabled={busy} type="submit">
              {busy ? "Saving…" : "Add staff"}
            </button>
          </form>
        </section>
      )}

      {exportRecords.length > 0 && (
        <MerchantTableExportActions
          records={exportRecords}
          title="Staff directory"
        />
      )}

      {rows.length > 0 && (
        <section className="merchant-panel merchant-dashboard-section">
          <div className="merchant-panel-heading">
            <div>
              <h2>Staff directory</h2>
              <p>Account, role, and workspace access for your team.</p>
            </div>
          </div>
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Staff member</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((staff) => (
                  <tr key={staff.id}>
                    <td>
                      <strong>{staff.user.name}</strong>
                      <small>{staff.user.email}</small>
                    </td>
                    <td>{staff.customRole?.name ?? getMerchantStaffRoleLabel(staff.role)}</td>
                    <td>
                      <span className={`merchant-status is-${staff.status}`}>
                        {staff.status}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="merchant-table-action"
                        href={`/merchant/staff/${encodeURIComponent(staff.id)}`}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {rows.map((staff) => (
        <section className="merchant-panel merchant-form-panel" key={staff.id}>
          <div className="merchant-panel-heading">
            <div>
              <h2>{staff.user.name}</h2>
              <p>{staff.user.email}</p>
            </div>
            <span className={`merchant-status is-${staff.status}`}>
              {staff.status}
            </span>
          </div>
          <form
            className="merchant-form-grid merchant-staff-form"
            onSubmit={(event) => saveAssignment(event, staff)}
          >
            <label>
              Role
              <select defaultValue={staff.customRoleId ? `custom:${staff.customRoleId}` : staff.role} name="role" onChange={(event) => applyRolePreset(event.target.value, event.currentTarget.form!)}>
                {(isWorkspaceOwner || staff.role === "owner") && <option disabled={!isWorkspaceOwner} value="owner">Shop owner</option>}
                {assignableRolePresets.map((preset) => <option key={preset.role} value={preset.role}>{preset.label}</option>)}
                {MERCHANT_STAFF_ROLE_PRESETS.some((preset) => preset.role === staff.role) &&
                !assignableRolePresets.some((preset) => preset.role === staff.role) && (
                  <option value={staff.role}>{getMerchantStaffRoleLabel(staff.role)} (current)</option>
                )}
                {isLegacyStaffRole(staff.role) && (
                  <option value={staff.role}>{getMerchantStaffRoleLabel(staff.role)}</option>
                )}
                {staff.customRole && !assignableCustomRoles.some((role) => role.id === staff.customRoleId) && (
                  <option value={`custom:${staff.customRole.id}`}>{staff.customRole.name} (current)</option>
                )}
                {assignableCustomRoles.map((role) => <option key={role.id} value={`custom:${role.id}`}>{role.name} (custom)</option>)}
              </select>
            </label>
            <fieldset
              disabled={
                Boolean(staff.customRole) ||
                Boolean(getMerchantStaffRolePermissions(staff.role))
              }
            >
              <legend>{staff.customRole ? `${staff.customRole.name} permissions` : "Permissions"}</legend>
              <p data-role-permission-summary>
                {getMerchantStaffRolePermissions(staff.role)
                  ?.map((permission) => MERCHANT_PERMISSION_LABELS[permission])
                  .join(", ")}
              </p>
              {staff.customRole
                ? <p>{staff.customRole.permissions
                    .filter(isMerchantPermission)
                    .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
                    .join(", ")}</p>
                : null}
              <label><input defaultChecked={staff.canManageProducts} name="canManageProducts" type="checkbox" /> Manage products</label>
              <label><input defaultChecked={staff.canManageOrders} name="canManageOrders" type="checkbox" /> Manage orders</label>
              <label><input defaultChecked={staff.canManageStaff} name="canManageStaff" type="checkbox" /> Manage staff</label>
              <label><input defaultChecked={staff.canManageFinancialProfile} name="canManageFinancialProfile" type="checkbox" /> Manage financial profile</label>
            </fieldset>
            <div className="merchant-form-actions">
              <button className="merchant-secondary-action" disabled={busy} type="submit">
                Save permissions
              </button>
              <button
                className={staff.status === "active" ? "merchant-table-action is-danger" : "merchant-secondary-action"}
                disabled={busy || (staff.role === "owner" && !isWorkspaceOwner)}
                onClick={() =>
                  setStatus(staff.id, staff.status === "active" ? "inactive" : "active")
                }
                type="button"
              >
                {staff.status === "active" ? "Suspend" : "Activate"}
              </button>
            </div>
          </form>
        </section>
      ))}
    </div>
  );
}
