"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MaintenanceToolsActions({
  maintenanceEnabled,
  scheduledPublishConfigured,
}: {
  maintenanceEnabled: boolean;
  scheduledPublishConfigured: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function run(action: "scheduled-publish" | "maintenance-enable" | "maintenance-disable") {
    setBusy(action);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/monitoring/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { notice?: string; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error || "Maintenance action could not run.");
      }
      setNotice(payload?.notice ?? "Maintenance action completed.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Maintenance action could not run.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="super-admin-confirm-actions">
      <button
        className="super-admin-row-action"
        disabled={busy !== "" || !scheduledPublishConfigured}
        onClick={() => run("scheduled-publish")}
        type="button"
      >
        {busy === "scheduled-publish" ? "Running…" : "Publish due scheduled products"}
      </button>
      {maintenanceEnabled ? (
        <button
          className="super-admin-row-action is-warning"
          disabled={busy !== ""}
          onClick={() => run("maintenance-disable")}
          type="button"
        >
          {busy === "maintenance-disable" ? "Disabling…" : "Disable maintenance mode"}
        </button>
      ) : (
        <button
          className="super-admin-row-action is-danger"
          disabled={busy !== ""}
          onClick={() => run("maintenance-enable")}
          type="button"
        >
          {busy === "maintenance-enable" ? "Enabling…" : "Enable maintenance mode"}
        </button>
      )}
      {error && <p className="is-error" role="alert">{error}</p>}
      {notice && <p className="is-success" role="status">{notice}</p>}
      {!scheduledPublishConfigured && (
        <p className="super-admin-data-note" role="note">
          Scheduled publishing requires NEXTAUTH_URL and CRON_SECRET of at least 32 characters.
        </p>
      )}
    </div>
  );
}
