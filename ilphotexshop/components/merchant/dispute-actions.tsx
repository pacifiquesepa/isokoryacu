"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MerchantDisputeActions({
  disputeId,
  status,
}: {
  disputeId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showResolution, setShowResolution] = useState(false);
  const [resolution, setResolution] = useState("");
  const [error, setError] = useState("");

  async function update(action: "review" | "resolve" | "close") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/seller/orders/disputes/${encodeURIComponent(disputeId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            resolution: resolution.trim() || undefined,
          }),
        },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Dispute could not be updated.");
      }
      setShowResolution(false);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Dispute could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (status === "resolved" || status === "closed") return null;

  return (
    <span className="merchant-resolution-actions">
      {status === "open" && (
        <button
          className="merchant-table-action"
          disabled={busy}
          onClick={() => update("review")}
          type="button"
        >
          Review
        </button>
      )}
      {showResolution ? (
        <>
          <textarea
            aria-label="Dispute resolution"
            maxLength={500}
            onChange={(event) => setResolution(event.target.value)}
            placeholder="Resolution note (required)"
            rows={2}
            value={resolution}
          />
          <button
            className="merchant-table-action"
            disabled={busy || resolution.trim().length < 3}
            onClick={() => update("resolve")}
            type="button"
          >
            Confirm resolution
          </button>
          <button
            className="merchant-table-action"
            disabled={busy}
            onClick={() => setShowResolution(false)}
            type="button"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          className="merchant-table-action"
          disabled={busy}
          onClick={() => setShowResolution(true)}
          type="button"
        >
          Resolve
        </button>
      )}
      <button
        className="merchant-table-action is-danger"
        disabled={busy}
        onClick={() => update("close")}
        type="button"
      >
        Close
      </button>
      {error && (
        <span aria-live="polite" className="merchant-form-error">
          {error}
        </span>
      )}
    </span>
  );
}
