"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

export default function MessageMerchantAboutOrder({
  orderId,
  merchantId,
  merchantName,
}: {
  orderId: string;
  merchantId: string;
  merchantName: string;
}) {
  const router = useRouter();
  const notify = useToast();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function startConversation() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/checkout/merchant-conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantId,
          orderId,
          subject: `Question about order ${orderId}`,
          message: message.trim() || `I have a question about order ${orderId}.`,
        }),
      });
      const result = await response.json().catch(() => null) as
        | { conversationId?: string; error?: string }
        | null;
      if (!response.ok || !result?.conversationId) {
        throw new Error(result?.error ?? "Message could not be sent.");
      }
      notify("Message sent.", "success");
      router.push(`/account/messages/${encodeURIComponent(result.conversationId)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Message could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-order-merchant-contact">
      <label>
        <span>Message {merchantName}</span>
        <textarea
          maxLength={4000}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Ask a question about this order…"
          rows={2}
          value={message}
        />
      </label>
      <button
        className="customer-order-card-action"
        disabled={busy}
        onClick={() => void startConversation()}
        type="button"
      >
        {busy ? "Sending…" : "Message shop"}
      </button>
    </div>
  );
}
