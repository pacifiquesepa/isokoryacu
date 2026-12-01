"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SuperAdminPaymentAccountStatusAction({
  id,
  isActive,
}: {
  id: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [authenticatorCode, setAuthenticatorCode] = useState("");

  async function toggleStatus() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/super-admin/payments/accounts/${encodeURIComponent(id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            isActive: !isActive,
            password,
            authenticatorCode: authenticatorCode || undefined,
          }),
        },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Payment account status could not be changed.");
      }
      setPassword("");
      setAuthenticatorCode("");
      setConfirming(false);
      router.refresh();
    } catch (caught) {
      console.error("Could not change payment account status", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Payment account status could not be changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="super-admin-record-row-actions">
      {confirming ? (
        <>
          <input
            aria-label="Confirm payment account change with password"
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            type="password"
            value={password}
          />
          <input
            aria-label="Authenticator code"
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={6}
            onChange={(event) =>
              setAuthenticatorCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            pattern="[0-9]{6}"
            placeholder="Authenticator code if enabled"
            value={authenticatorCode}
          />
          <button
            className={`super-admin-row-action${isActive ? " is-warning" : ""}`}
            disabled={busy || !password}
            onClick={toggleStatus}
            type="button"
          >
            {busy ? "Saving…" : "Confirm"}
          </button>
          <button
            className="super-admin-row-action"
            disabled={busy}
            onClick={() => setConfirming(false)}
            type="button"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          className={`super-admin-row-action${isActive ? " is-warning" : ""}`}
          disabled={busy}
          onClick={() => setConfirming(true)}
          type="button"
        >
          {isActive ? "Deactivate" : "Activate"}
        </button>
      )}
      {error && (
        <small className="super-admin-row-action-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
