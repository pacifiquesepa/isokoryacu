"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function CustomerNotificationActions({
  notificationId,
  announcementId,
}: {
  notificationId?: string;
  announcementId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useToastStatus(error, notice);

  async function postAction(url: string, successNotice: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, { method: "POST" });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Notification could not be updated.");
      }
      setNotice(successNotice);
      router.refresh();
    } catch (caught) {
      console.error("Could not update customer notification", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Notification could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-wishlist-actions">
      {notificationId && (
        <button
          className="customer-order-view"
          disabled={busy}
          onClick={() =>
            void postAction(
              `/api/account/notifications/${encodeURIComponent(notificationId)}/read`,
              "Marked as read.",
            )
          }
          type="button"
        >
          Mark read
        </button>
      )}
      {announcementId && (
        <button
          className="customer-order-view"
          disabled={busy}
          onClick={() =>
            void postAction(
              `/api/announcements/${encodeURIComponent(announcementId)}/dismiss`,
              "Promotion dismissed.",
            )
          }
          type="button"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
