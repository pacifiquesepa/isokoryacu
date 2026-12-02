"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function MerchantSupportTicketReply({
  ticketId,
}: {
  ticketId: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/seller/support-tickets/${encodeURIComponent(ticketId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        },
      );
      const result = await response.json().catch(() => null) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error ?? "Reply could not be sent.");
      }
      setBody("");
      setNotice("Reply sent.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reply could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="merchant-conversation-composer" onSubmit={submit}>
      <label>
        <span>Reply to support</span>
        <textarea
          maxLength={4000}
          onChange={(event) => setBody(event.target.value)}
          required
          rows={4}
          value={body}
        />
      </label>
      <button className="merchant-primary-action" disabled={busy} type="submit">
        {busy ? "Sending…" : "Send reply"}
      </button>
    </form>
  );
}
