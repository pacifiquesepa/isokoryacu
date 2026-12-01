"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import {
  translate,
  type Language,
} from "@/lib/marketplace-i18n";

export default function RequestProductQuote({
  productId,
  productName,
  language,
  className = "add-to-cart-button",
}: {
  productId: string;
  productName: string;
  language: Language;
  className?: string;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState("");

  async function requestQuote() {
    setStatus("sending");
    setErrorMessage("");
    try {
      const response = await fetch("/api/checkout/merchant-conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          subject: `Quote request: ${productName}`,
          message: `Please provide your final price for ${productName}.`,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error(translate(language, "quoteRequestSignIn"));
        }
        throw new Error(
          result?.error || translate(language, "quoteRequestError"),
        );
      }
      setStatus("sent");
    } catch (caught) {
      setErrorMessage(
        caught instanceof Error
          ? caught.message
          : translate(language, "quoteRequestError"),
      );
      setStatus("error");
    }
  }

  const label =
    status === "sending"
      ? translate(language, "requestingQuote")
      : translate(language, "requestQuote");

  return (
    <div className="quote-request-action">
      <button
        className={className}
        disabled={status === "sending" || status === "sent"}
        onClick={() => void requestQuote()}
        type="button"
      >
        <MessageCircle aria-hidden="true" size={15} />
        <span>{label}</span>
      </button>
      {status === "error" && (
        <span className="quote-request-error" role="alert">
          {errorMessage}
        </span>
      )}
      {status === "sent" && (
        <span className="quote-request-success" role="status">
          {translate(language, "quoteRequestSent")}
        </span>
      )}
    </div>
  );
}
