"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

export default function CustomerSupportTicketReply({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/account/support-tickets/${encodeURIComponent(ticketId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: String(formData.get("body") ?? "").trim() }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Reply could not be sent.");
      form.reset();
      notify("Reply sent.", "success");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reply could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="customer-support-reply" onSubmit={submit}>
      <label>
        Reply
        <textarea maxLength={4000} minLength={1} name="body" required rows={4} />
      </label>
      <button disabled={busy} type="submit">{busy ? "Sending…" : "Send reply"}</button>
    </form>
  );
}
