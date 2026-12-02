"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function ConversationActions({
  conversationId,
  status,
}: {
  conversationId: string;
  status: "open" | "closed";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function changeState(action: "close" | "reopen") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/super-admin/communication/conversations/${encodeURIComponent(conversationId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error || "Conversation could not be updated.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Conversation could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="super-admin-conversation-actions">
      {status === "open" ? (
        <div className="super-admin-confirm-actions">
            <button
              className="super-admin-row-action is-muted"
              disabled={busy}
              onClick={() => changeState("close")}
              type="button"
            >
              Close conversation
            </button>
        </div>
      ) : (
        <button
          className="super-admin-row-action"
          disabled={busy}
          onClick={() => changeState("reopen")}
          type="button"
        >
          Reopen conversation
        </button>
      )}
    </div>
  );
}
