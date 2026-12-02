"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

export default function CustomerRefundRequestForm({
  orderId,
  currency,
  maximumAmount,
}: {
  orderId: string;
  currency: string;
  maximumAmount: number;
}) {
  const router = useRouter();
  const notify = useToast();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(maximumAmount));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useToastStatus(error);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestedAmount = Number(amount);
    if (
      !Number.isSafeInteger(requestedAmount) ||
      requestedAmount < 1 ||
      requestedAmount > maximumAmount
    ) {
      setError(`Enter an amount between 1 and ${maximumAmount}.`);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/refunds`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: requestedAmount,
            currency,
            reason,
          }),
        },
      );
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error("The refund service returned an invalid response.");
      }
      if (!response.ok) {
        const message =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Your request could not be submitted.";
        throw new Error(message);
      }
      setOpen(false);
      setReason("");
      notify("Return/refund request submitted.", "success");
      router.refresh();
    } catch (requestError) {
      console.error("Could not submit the customer refund request", requestError);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Your request could not be submitted.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="customer-refund-request">
      <button
        aria-expanded={open}
        className="customer-dashboard-primary"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <RotateCcw aria-hidden="true" size={16} />
        Request return / refund
      </button>
      {open && (
        <form className="customer-refund-request-form" onSubmit={submitRequest}>
          <label htmlFor={`${id}-amount`}>
            Amount ({currency})
            <input
              id={`${id}-amount`}
              max={maximumAmount}
              min={1}
              onChange={(event) => setAmount(event.target.value)}
              required
              step={1}
              type="number"
              value={amount}
            />
          </label>
          <label htmlFor={`${id}-reason`}>
            Reason for return or refund
            <textarea
              id={`${id}-reason`}
              maxLength={500}
              minLength={3}
              onChange={(event) => setReason(event.target.value)}
              required
              rows={4}
              value={reason}
            />
          </label>
          <div className="customer-refund-request-actions">
            <button
              className="customer-order-view"
              disabled={submitting}
              onClick={() => setOpen(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="customer-dashboard-primary"
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Submitting…" : "Submit request"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
