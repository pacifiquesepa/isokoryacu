"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";
import {
  getMerchantStaffRolePermissions,
  legacyMerchantPermissions,
  isMerchantPermission,
  MERCHANT_PERMISSION_LABELS,
  MERCHANT_STAFF_ROLE_PRESETS,
  legacyPermissionFlags,
} from "@/lib/merchant-permissions";

export default function CreateStaffInvitation({
  customRoles,
  canAssignOwner,
  grantablePermissions,
}: {
  customRoles: { id: string; name: string; permissions: string[] }[];
  canAssignOwner: boolean;
  grantablePermissions: string[];
}) {
  const assignableRolePresets = MERCHANT_STAFF_ROLE_PRESETS.filter((preset) =>
    (getMerchantStaffRolePermissions(preset.role) ?? []).every((permission) =>
      grantablePermissions.includes(permission),
    ),
  );
  const initialRole: string =
    assignableRolePresets[0]?.role ??
    (canAssignOwner
      ? "owner"
      : customRoles[0]
        ? `custom:${customRoles[0].id}`
        : "");
  const initialRolePermissions = getMerchantStaffRolePermissions(
    initialRole && !initialRole.startsWith("custom:")
      ? initialRole as Parameters<typeof getMerchantStaffRolePermissions>[0]
      : "support",
  );
  const initialRoleFlags =
    initialRole === "owner"
      ? {
          canManageProducts: true,
          canManageOrders: true,
          canManageStaff: true,
          canManageFinancialProfile: true,
        }
      : initialRolePermissions
        ? legacyPermissionFlags(initialRolePermissions)
        : {
            canManageProducts: false,
            canManageOrders: false,
            canManageStaff: false,
            canManageFinancialProfile: false,
          };
  const router = useRouter();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>(initialRole);
  const [invitationLink, setInvitationLink] = useState("");
  const [copyNotice, setCopyNotice] = useState("");
  const [manualShareRequired, setManualShareRequired] = useState(false);
  useToastStatus(error, notice);
  const selectedCustomRole = customRoles.find((role) => `custom:${role.id}` === selectedRole);
  const selectedPresetPermissions = MERCHANT_STAFF_ROLE_PRESETS.find(
    (preset) => preset.role === selectedRole,
  );

  function applyRolePreset(roleValue: string, form: HTMLFormElement) {
    const presetPermissions = getMerchantStaffRolePermissions(
      roleValue as Parameters<typeof getMerchantStaffRolePermissions>[0],
    );
    const fieldset = form.querySelector("fieldset");
    if (fieldset instanceof HTMLFieldSetElement) {
      fieldset.disabled = roleValue.startsWith("custom:") || Boolean(presetPermissions);
    }
    if (roleValue.startsWith("custom:")) return;
    const flags =
      roleValue === "owner"
        ? {
            canManageProducts: true,
            canManageOrders: true,
            canManageStaff: true,
            canManageFinancialProfile: true,
          }
        : legacyPermissionFlags(
            presetPermissions ??
              legacyMerchantPermissions(
                {
                  canManageProducts: false,
                  canManageOrders: false,
                  canManageStaff: false,
                  canManageFinancialProfile: false,
                },
                roleValue as Parameters<typeof legacyMerchantPermissions>[1],
              ),
          );
    for (const [name, checked] of Object.entries(flags)) {
      const input = form.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.checked = checked;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const selected = String(formData.get("merchantRole") ?? "support");
    const customRoleId = selected.startsWith("custom:") ? selected.slice(7) : null;
    setBusy(true);
    setError("");
    setNotice("");
    setCopyNotice("");
    setManualShareRequired(false);
    try {
      const response = await fetch("/api/seller/staff/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(formData.get("name") ?? ""),
          email: String(formData.get("email") ?? ""),
          merchantRole: customRoleId ? "support" : selected,
          customRoleId,
          canManageProducts: formData.get("canManageProducts") === "on",
          canManageOrders: formData.get("canManageOrders") === "on",
          canManageStaff: formData.get("canManageStaff") === "on",
          canManageFinancialProfile: formData.get("canManageFinancialProfile") === "on",
        }),
      });
      const result = await response.json().catch(() => null) as
        | { error?: string; acceptUrl?: string }
        | null;
      if (!response.ok) {
        if (result?.acceptUrl) {
          setInvitationLink(new URL(result.acceptUrl, window.location.origin).toString());
          setManualShareRequired(true);
          setNotice("Copy and share this link manually because email delivery failed.");
        }
        throw new Error(result?.error ?? "Invitation could not be created.");
      }
      form.reset();
      setSelectedRole(initialRole);
      setInvitationLink("");
      setNotice("Invitation created and sent by email.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invitation could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="merchant-form-grid merchant-staff-form" onSubmit={submit}>
      {!assignableRolePresets.length && !customRoles.length && !canAssignOwner && (
        <p role="status">You do not have a role whose permissions you can grant.</p>
      )}
      <label>Name<input name="name" maxLength={100} minLength={2} required /></label>
      <label>Email<input name="email" maxLength={254} required type="email" /></label>
      <label>
        Role
        <select
          name="merchantRole"
          onChange={(event) => {
            const role = event.target.value;
            setSelectedRole(role);
            if (event.currentTarget.form) applyRolePreset(role, event.currentTarget.form);
          }}
          value={selectedRole}
        >
          {!assignableRolePresets.length && !customRoles.length && !canAssignOwner && (
            <option value="">No assignable roles</option>
          )}
          {canAssignOwner && <option value="owner">Shop owner</option>}
          {assignableRolePresets.map((preset) => (
            <option key={preset.role} value={preset.role}>{preset.label}</option>
          ))}
          {customRoles.map((role) => <option key={role.id} value={`custom:${role.id}`}>{role.name} (custom)</option>)}
        </select>
      </label>
      <fieldset
        disabled={
          selectedRole.startsWith("custom:") ||
          Boolean(selectedPresetPermissions)
        }
      >
        <legend>{selectedRole.startsWith("custom:") ? "Permissions from selected custom role" : "Permissions"}</legend>
        {selectedCustomRole && (
          <p>
            {selectedCustomRole.permissions
              .filter(isMerchantPermission)
              .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
              .join(", ")}
          </p>
        )}
        {selectedPresetPermissions && (
          <p>
            {selectedPresetPermissions.permissions
              .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
              .join(", ")}
          </p>
        )}
        <label><input defaultChecked={initialRoleFlags.canManageProducts} name="canManageProducts" type="checkbox" /> Manage products</label>
        <label><input defaultChecked={initialRoleFlags.canManageOrders} name="canManageOrders" type="checkbox" /> Manage orders</label>
        <label><input defaultChecked={initialRoleFlags.canManageStaff} name="canManageStaff" type="checkbox" /> Manage staff</label>
        <label><input defaultChecked={initialRoleFlags.canManageFinancialProfile} name="canManageFinancialProfile" type="checkbox" /> Manage financial profile</label>
      </fieldset>
      <button
        className="merchant-primary-action"
        disabled={busy || (!assignableRolePresets.length && !customRoles.length && !canAssignOwner)}
        type="submit"
      >
        {busy ? "Creating…" : "Create invitation"}
      </button>
      {invitationLink && (
        <div className="merchant-invitation-link">
          <label>
            Manual invitation link
            <input onFocus={(event) => event.currentTarget.select()} readOnly value={invitationLink} />
          </label>
          {manualShareRequired && (
            <p className="merchant-form-hint">
              Email delivery failed. Copy and share this link manually.
            </p>
          )}
          <button
            className="merchant-secondary-action"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(invitationLink);
                setCopyNotice("");
                notify("Invitation link copied.", "success");
              } catch {
                setCopyNotice("Copy the selected link manually.");
              }
            }}
            type="button"
          >
            Copy link
          </button>
          {copyNotice && <span role="status">{copyNotice}</span>}
        </div>
      )}
    </form>
  );
}
