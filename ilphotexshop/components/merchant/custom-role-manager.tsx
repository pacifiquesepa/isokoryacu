"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  MERCHANT_PERMISSIONS,
  MERCHANT_PERMISSION_LABELS,
} from "@/lib/merchant-permissions";

type CustomRole = {
  id: string;
  name: string;
  permissions: string[];
  _count: { assignments: number; invitations: number };
};

export default function MerchantCustomRoleManager({
  roles,
  grantablePermissions,
}: {
  roles: CustomRole[];
  grantablePermissions: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function saveRole(event: FormEvent<HTMLFormElement>, roleId?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        roleId ? `/api/seller/staff/roles/${encodeURIComponent(roleId)}` : "/api/seller/staff/roles",
        {
          method: roleId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: String(formData.get("name") ?? ""),
            permissions: formData.getAll("permissions").map(String),
          }),
        },
      );
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Custom role could not be saved.");
      setNotice(roleId ? "Custom role updated." : "Custom role created.");
      if (!roleId) form.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Custom role could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRole(role: CustomRole) {
    if (!window.confirm(`Delete the "${role.name}" custom role?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/seller/staff/roles/${encodeURIComponent(role.id)}`, {
        method: "DELETE",
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Custom role could not be deleted.");
      setNotice("Custom role deleted.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Custom role could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  function permissionOptions(selected: readonly string[]) {
    const grantable = new Set(grantablePermissions);
    return (
      <fieldset>
        <legend>Permissions</legend>
        <div className="merchant-form-grid">
          {MERCHANT_PERMISSIONS.map((permission) => (
            <label key={permission}>
              <input
                defaultChecked={selected.includes(permission)}
                disabled={!grantable.has(permission) && !selected.includes(permission)}
                name="permissions"
                type="checkbox"
                value={permission}
              />
              {MERCHANT_PERMISSION_LABELS[permission]}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <section className="merchant-panel merchant-form-panel">
      <div className="merchant-panel-heading">
        <div>
          <h2>Custom roles</h2>
          <p>Build shop-specific roles with only the permissions each teammate needs.</p>
        </div>
      </div>
      <form className="merchant-form-grid" onSubmit={(event) => saveRole(event)}>
        <label>
          New role name
          <input maxLength={80} minLength={2} name="name" required />
        </label>
        {permissionOptions(grantablePermissions.includes("dashboard.view") ? ["dashboard.view"] : [])}
        <button className="merchant-primary-action" disabled={busy} type="submit">
          {busy ? "Saving…" : "Create custom role"}
        </button>
      </form>
      {roles.map((role) => (
        <form
          className="merchant-form-grid merchant-dashboard-section"
          key={role.id}
          onSubmit={(event) => saveRole(event, role.id)}
        >
          <label>
            Role name
            <input defaultValue={role.name} maxLength={80} minLength={2} name="name" required />
          </label>
          <p>
            Assigned to {role._count.assignments} staff member(s) and {role._count.invitations} pending invitation(s).
          </p>
          {permissionOptions(role.permissions)}
          <div className="merchant-form-actions">
            <button className="merchant-secondary-action" disabled={busy} type="submit">
              Save role
            </button>
            <button
              className="merchant-table-action is-danger"
              disabled={busy || role._count.assignments > 0 || role._count.invitations > 0}
              onClick={() => void deleteRole(role)}
              type="button"
            >
              Delete role
            </button>
          </div>
        </form>
      ))}
      {error && <p className="merchant-form-error" role="alert">{error}</p>}
      {notice && <p className="merchant-form-success" role="status">{notice}</p>}
    </section>
  );
}
