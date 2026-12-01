"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MerchantRefundActions({
  refundId,
  status,
}: {
  refundId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function update(action: "approve" | "reject" | "cancel") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/seller/orders/refunds/${encodeURIComponent(refundId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Return request could not be updated.");
      }
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Return request could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (status !== "requested" && status !== "approved") return null;

  return (
    <span className="merchant-resolution-actions">
      {status === "requested" && (
        <>
          <button
            className="merchant-table-action"
            disabled={busy}
            onClick={() => update("approve")}
            type="button"
          >
            Approve
          </button>
          <button
            className="merchant-table-action is-danger"
            disabled={busy}
            onClick={() => update("reject")}
            type="button"
          >
            Reject
          </button>
        </>
      )}
      {status === "approved" && (
        <button
          className="merchant-table-action is-danger"
          disabled={busy}
          onClick={() => update("cancel")}
          type="button"
        >
          Cancel approval
        </button>
      )}
      {error && (
        <span aria-live="polite" className="merchant-form-error">
          {error}
        </span>
      )}
    </span>
  );
}
