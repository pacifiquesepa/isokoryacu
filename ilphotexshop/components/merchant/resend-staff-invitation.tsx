"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

export default function ResendStaffInvitation({ id }: { id: string }) {
  const router = useRouter();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [manualLink, setManualLink] = useState("");
  const [manualCopyNeeded, setManualCopyNeeded] = useState(false);
  useToastStatus(error, notice);

  async function resend() {
    setBusy(true);
    setError("");
    setNotice("");
    setManualLink("");
    setManualCopyNeeded(false);
    try {
      const response = await fetch(
        `/api/seller/staff/invitations/${encodeURIComponent(id)}/resend`,
        { method: "POST" },
      );
      const result = await response.json().catch(() => null) as
        | { error?: string; acceptUrl?: string }
        | null;
      if (!response.ok) {
        if (result?.acceptUrl) {
          setManualLink(new URL(result.acceptUrl, window.location.origin).toString());
        }
        throw new Error(result?.error ?? "Invitation could not be resent.");
      }
      setNotice("Invitation email sent.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invitation could not be resent.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(manualLink);
      setManualCopyNeeded(false);
      notify("Invitation link copied.", "success");
    } catch {
      setManualCopyNeeded(true);
    }
  }

  return (
    <div className="merchant-invitation-action">
      <button
        className="merchant-secondary-action"
        disabled={busy}
        onClick={resend}
        type="button"
      >
        {busy ? "Sending…" : "Resend email"}
      </button>
      {manualLink && (
        <div className="merchant-invitation-link">
          <p className="merchant-form-hint">
            Email delivery failed. Copy and share this link manually.
          </p>
          <label>
            Manual invitation link
            <input onFocus={(event) => event.currentTarget.select()} readOnly value={manualLink} />
          </label>
          <button className="merchant-secondary-action" onClick={copyLink} type="button">
            Copy link
          </button>
        </div>
      )}
      {manualCopyNeeded && <span role="note">Select and copy the invitation link manually.</span>}
    </div>
  );
}
