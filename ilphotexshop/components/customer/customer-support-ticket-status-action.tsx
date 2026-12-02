"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CustomerSupportTicketStatusAction({
  ticketId,
  status,
}: {
  ticketId: string;
  status: "open" | "in_progress" | "resolved" | "closed";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function update(nextStatus: "open" | "closed") {
    setBusy(true);
    try {
      await fetch(`/api/account/support-tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (status === "closed") {
    return (
      <button className="customer-order-view" disabled={busy} onClick={() => void update("open")} type="button">
        Reopen ticket
      </button>
    );
  }
  return (
    <button className="customer-order-view" disabled={busy} onClick={() => void update("closed")} type="button">
      Close ticket
    </button>
  );
}
