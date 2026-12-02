"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

export default function ConfirmDeliveryAction({ orderId }: { orderId: string }) {
  const router = useRouter();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function confirmDelivery() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/confirm-delivery`,
        { method: "POST" },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Receipt could not be confirmed.");
      }
      notify("Delivery confirmed.", "success");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Receipt could not be confirmed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-order-cancel">
      <button
        className="customer-orders-back"
        disabled={busy}
        onClick={confirmDelivery}
        type="button"
      >
        {busy ? "Confirming…" : "Confirm receipt"}
      </button>
    </div>
  );
}
