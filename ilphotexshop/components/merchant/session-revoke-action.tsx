"use client";

import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";
import { useRouter } from "next/navigation";

export default function MerchantSessionRevokeAction({
  sessionId,
}: {
  sessionId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function revoke() {
    if (!window.confirm("Sign out this session?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/security/sessions/${encodeURIComponent(sessionId)}`,
        { method: "DELETE" },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error ?? "The session could not be revoked.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The session could not be revoked.");
      setBusy(false);
    }
  }

  return (
    <span>
      <button
        className="merchant-table-action is-danger"
        disabled={busy}
        onClick={revoke}
        type="button"
      >
        {busy ? "Revoking…" : "Revoke"}
      </button>
    </span>
  );
}
