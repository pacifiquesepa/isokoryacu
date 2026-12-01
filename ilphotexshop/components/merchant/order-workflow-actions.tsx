"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type MerchantFulfillmentStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "ready_for_delivery"
  | "shipped"
  | "delivered"
  | "cancelled";

export default function MerchantOrderWorkflowActions({
  orderId,
  status,
  canCancel,
}: {
  orderId: string;
  status: MerchantFulfillmentStatus;
  canCancel: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  async function updateStatus(nextStatus: MerchantFulfillmentStatus) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/seller/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            ...(nextStatus === "shipped"
              ? { carrier, trackingNumber, ...(notes ? { notes } : {}) }
              : nextStatus === "delivered" && notes
                ? { notes }
                : {}),
          }),
        },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Fulfillment could not be updated.");
      }
      setConfirmCancel(false);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Fulfillment could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="merchant-order-actions">
      {status === "pending" && (
        <>
          <button
            className="merchant-table-action"
            disabled={busy}
            onClick={() => updateStatus("confirmed")}
            type="button"
          >
            Confirm order
          </button>
          {canCancel &&
            (confirmCancel ? (
              <>
                <button
                  className="merchant-table-action is-danger"
                  disabled={busy}
                  onClick={() => updateStatus("cancelled")}
                  type="button"
                >
                  Confirm cancellation
                </button>
                <button
                  className="merchant-table-action"
                  disabled={busy}
                  onClick={() => setConfirmCancel(false)}
                  type="button"
                >
                  Keep order
                </button>
              </>
            ) : (
              <button
                className="merchant-table-action is-danger"
                disabled={busy}
                onClick={() => setConfirmCancel(true)}
                type="button"
              >
                Cancel order
              </button>
            ))}
        </>
      )}
      {status === "confirmed" && (
        <button
          className="merchant-table-action"
          disabled={busy}
          onClick={() => updateStatus("processing")}
          type="button"
        >
          Start processing
        </button>
      )}
      {status === "processing" && (
        <button
          className="merchant-table-action"
          disabled={busy}
          onClick={() => updateStatus("ready_for_delivery")}
          type="button"
        >
          Mark ready for delivery
        </button>
      )}
      {status === "ready_for_delivery" && (
        <form
          className="merchant-shipment-form"
          onSubmit={(event) => {
            event.preventDefault();
            updateStatus("shipped");
          }}
        >
          <label>
            Carrier
            <input
              autoComplete="organization"
              maxLength={160}
              onChange={(event) => setCarrier(event.target.value)}
              required
              value={carrier}
            />
          </label>
          <label>
            Tracking number
            <input
              maxLength={160}
              onChange={(event) => setTrackingNumber(event.target.value)}
              required
              value={trackingNumber}
            />
          </label>
          <label>
            Delivery note (optional)
            <input
              maxLength={500}
              onChange={(event) => setNotes(event.target.value)}
              value={notes}
            />
          </label>
          <button className="merchant-table-action" disabled={busy} type="submit">
            {busy ? "Saving…" : "Mark as shipped"}
          </button>
        </form>
      )}
      {status === "shipped" && (
        <>
          <label>
            Delivery note (optional)
            <input
              maxLength={500}
              onChange={(event) => setNotes(event.target.value)}
              value={notes}
            />
          </label>
          <button
            className="merchant-table-action"
            disabled={busy}
            onClick={() => updateStatus("delivered")}
            type="button"
          >
            Mark delivered
          </button>
        </>
      )}
      {(status === "delivered" || status === "cancelled") && (
        <span className="merchant-list-note">
          {status === "delivered"
            ? "Waiting for the customer to confirm receipt."
            : "This fulfillment is cancelled."}
        </span>
      )}
      {error && (
        <span className="merchant-form-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
