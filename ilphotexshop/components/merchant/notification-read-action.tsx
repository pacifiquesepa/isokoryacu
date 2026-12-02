"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function MerchantNotificationReadAction({
  notificationId,
}: {
  notificationId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function markAsRead() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/seller/notifications/${encodeURIComponent(notificationId)}`,
        { method: "PATCH" },
      );
      const result = await response.json().catch(() => null) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error ?? "Notification could not be updated.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Notification could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className="merchant-table-action"
        disabled={busy}
        onClick={() => void markAsRead()}
        type="button"
      >
        {busy ? "Updating…" : "Mark as read"}
      </button>
    </>
  );
}
