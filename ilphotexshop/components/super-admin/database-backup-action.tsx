"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DatabaseBackupAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function trigger() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/monitoring/backups", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | { run?: { status: string }; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error || "Backup could not be started.");
      }
      setNotice(
        payload?.run?.status === "failed"
          ? "Provider reported backup failure."
          : "Backup provider completed the request.",
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Backup could not be started.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        className="super-admin-row-action"
        disabled={busy}
        onClick={trigger}
        type="button"
      >
        {busy ? "Starting…" : "Start database backup"}
      </button>
      {error && <p className="is-error" role="alert">{error}</p>}
      {notice && <p className="is-success" role="status">{notice}</p>}
    </div>
  );
}
