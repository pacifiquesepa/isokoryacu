"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function AdminSupportTicketActions({
  ticketId,
  status,
}: {
  ticketId: string;
  status: "open" | "in_progress" | "resolved" | "closed";
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [nextStatus, setNextStatus] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);
  const ticketUrl = `/api/admin/support-tickets/${encodeURIComponent(ticketId)}`;

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${ticketUrl}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const result = await response.json().catch(() => null) as
        | { error?: string }
        | null;
      if (!response.ok) throw new Error(result?.error ?? "Reply could not be sent.");
      setBody("");
      setNotice("Reply sent.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reply could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(ticketUrl, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json().catch(() => null) as
        | { error?: string }
        | null;
      if (!response.ok) throw new Error(result?.error ?? "Status could not be updated.");
      setNotice("Ticket status updated.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Status could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="merchant-conversation-composer">
      <form onSubmit={submitReply}>
        <label>
          <span>Reply to requester</span>
          <textarea
            maxLength={4000}
            onChange={(event) => setBody(event.target.value)}
            required
            rows={4}
            value={body}
          />
        </label>
        <button className="merchant-primary-action" disabled={busy || status === "closed"} type="submit">
          {busy ? "Saving…" : "Send reply"}
        </button>
      </form>
      <div className="merchant-form-grid">
        <label>
          Status
          <select
            onChange={(event) => setNextStatus(event.target.value as typeof status)}
            value={nextStatus}
          >
            <option value="open">Open</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <button className="merchant-secondary-action" disabled={busy} onClick={() => void updateStatus()} type="button">
          Update status
        </button>
      </div>
    </div>
  );
}
