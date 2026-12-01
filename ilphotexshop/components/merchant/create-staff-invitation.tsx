"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  isMerchantPermission,
  MERCHANT_PERMISSION_LABELS,
} from "@/lib/merchant-permissions";

export default function CreateStaffInvitation({
  customRoles,
  canAssignOwner,
}: {
  customRoles: { id: string; name: string; permissions: string[] }[];
  canAssignOwner: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedRole, setSelectedRole] = useState("support");
  const selectedCustomRole = customRoles.find((role) => `custom:${role.id}` === selectedRole);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const selected = String(formData.get("merchantRole") ?? "support");
    const customRoleId = selected.startsWith("custom:") ? selected.slice(7) : null;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/seller/staff/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(formData.get("name") ?? ""),
          email: String(formData.get("email") ?? ""),
          merchantRole: customRoleId ? "support" : selected,
          customRoleId,
          canManageProducts: !customRoleId && formData.get("canManageProducts") === "on",
          canManageOrders: !customRoleId && formData.get("canManageOrders") === "on",
          canManageStaff: !customRoleId && formData.get("canManageStaff") === "on",
          canManageFinancialProfile: !customRoleId && formData.get("canManageFinancialProfile") === "on",
        }),
      });
      const result = await response.json().catch(() => null) as
        | { error?: string; acceptUrl?: string }
        | null;
      if (!response.ok) throw new Error(result?.error ?? "Invitation could not be created.");
      form.reset();
      setSelectedRole("support");
      setNotice("Invitation created. Secure acceptance link: " + (result?.acceptUrl ?? ""));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invitation could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label>Name<input name="name" maxLength={100} minLength={2} required /></label>
      <label>Email<input name="email" maxLength={254} required type="email" /></label>
      <label>
        Role
        <select
          name="merchantRole"
          onChange={(event) => setSelectedRole(event.target.value)}
          value={selectedRole}
        >
          {canAssignOwner && <option value="owner">Shop owner</option>}
          <option value="manager">Shop manager</option>
          <option value="operations">Operations</option>
          <option value="support">Customer support</option>
          <option value="finance">Accountant</option>
          {customRoles.map((role) => <option key={role.id} value={`custom:${role.id}`}>{role.name} (custom)</option>)}
        </select>
      </label>
      <fieldset disabled={selectedRole.startsWith("custom:")}>
        <legend>{selectedRole.startsWith("custom:") ? "Permissions from selected custom role" : "Permissions"}</legend>
        {selectedCustomRole && (
          <p>
            {selectedCustomRole.permissions
              .filter(isMerchantPermission)
              .map((permission) => MERCHANT_PERMISSION_LABELS[permission])
              .join(", ")}
          </p>
        )}
        <label><input name="canManageProducts" type="checkbox" /> Manage products</label>
        <label><input name="canManageOrders" type="checkbox" /> Manage orders</label>
        <label><input name="canManageStaff" type="checkbox" /> Manage staff</label>
        <label><input name="canManageFinancialProfile" type="checkbox" /> Manage financial profile</label>
      </fieldset>
      <button className="merchant-primary-action" disabled={busy} type="submit">{busy ? "Creating…" : "Create invitation"}</button>
      {error && <p className="merchant-form-error" role="alert">{error}</p>}
      {notice && <p className="merchant-form-success" role="status">{notice}</p>}
    </form>
  );
}
