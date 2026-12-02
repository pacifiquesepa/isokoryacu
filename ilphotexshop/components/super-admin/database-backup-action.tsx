"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shared/toast-provider";

export default function DatabaseBackupAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function trigger() {
    setBusy(true);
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
      if (payload?.run?.status === "failed") {
        toast("Provider reported backup failure.", "error");
      } else {
        toast("Backup provider completed the request.", "success");
      }
      router.refresh();
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Backup could not be started.", "error");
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
    </div>
  );
}
