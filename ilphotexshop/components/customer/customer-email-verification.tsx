"use client";

import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

type CustomerEmailVerificationProps = {
  verifiedAt: Date | null;
};

export default function CustomerEmailVerification({
  verifiedAt,
}: CustomerEmailVerificationProps) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);
  const [verified, setVerified] = useState(Boolean(verifiedAt));

  async function sendCode() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/profile/email-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send" }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; verified?: boolean }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Verification code could not be sent.");
      }
      if (result?.verified) {
        setVerified(true);
        setNotice("Your email address is already verified.");
        return;
      }
      setSent(true);
      setNotice("A verification code was sent.");
    } catch (caught) {
      console.error("Could not send customer email verification code", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Verification code could not be sent.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/profile/email-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", code }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; verified?: boolean }
        | null;
      if (!response.ok || !result?.verified) {
        throw new Error(result?.error || "Email could not be verified.");
      }
      setVerified(true);
      setSent(false);
      setCode("");
      setNotice("Your email address is verified.");
    } catch (caught) {
      console.error("Could not verify customer email", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Email could not be verified.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (verified) {
    return (
      <span className="customer-profile-verification is-verified">
        Verified{verifiedAt ? ` · ${new Intl.DateTimeFormat("en-RW", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(verifiedAt)}` : ""}
      </span>
    );
  }

  return (
    <div className="customer-profile-verification-block">
      <span className="customer-profile-verification is-unverified">
        Not verified
      </span>
      {!sent ? (
        <button disabled={busy} onClick={sendCode} type="button">
          {busy ? "Sending…" : "Verify email"}
        </button>
      ) : (
        <form onSubmit={verifyCode}>
          <label>
            6-digit code
            <input
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
              minLength={6}
              onChange={(event) => setCode(event.currentTarget.value.replace(/\D/g, ""))}
              pattern="[0-9]{6}"
              required
              value={code}
            />
          </label>
          <button disabled={busy || code.length !== 6} type="submit">
            {busy ? "Checking…" : "Confirm"}
          </button>
          <button
            className="is-secondary"
            disabled={busy}
            onClick={() => {
              setSent(false);
              setCode("");
              setNotice("");
            }}
            type="button"
          >
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
