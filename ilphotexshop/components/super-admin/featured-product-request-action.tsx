"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function FeaturedProductRequestAction({
  requestId,
  status,
}: {
  requestId: string;
  status: "approved" | "rejected";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function review() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/super-admin/featured-product-requests/${encodeURIComponent(requestId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Request could not be reviewed.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Request could not be reviewed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="super-admin-featured-product-action">
      <button
        className={`super-admin-row-action${status === "rejected" ? " is-warning" : ""}`}
        disabled={busy}
        onClick={review}
        type="button"
      >
        {busy ? "Saving…" : status === "approved" ? "Approve" : "Reject"}
      </button>
    </span>
  );
}
