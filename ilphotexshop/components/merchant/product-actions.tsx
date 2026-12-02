"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function MerchantProductActions({
  id,
  archived = false,
  canManage = true,
}: {
  id: string;
  archived?: boolean;
  canManage?: boolean;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function setArchived(nextArchived: boolean) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/seller/products/${encodeURIComponent(id)}/archive`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ archived: nextArchived }),
        },
      );
      const result = await response.json().catch(() => null) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error ?? "Product archive state could not be changed.");
      }
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Product archive state could not be changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/seller/products/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(result?.error || "Product could not be deleted.");
      }
      router.refresh();
    } catch (caught) {
      console.error("Could not delete merchant product", caught);
      setError(
        caught instanceof Error ? caught.message : "Product could not be deleted.",
      );
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="merchant-row-action-group">
      <Link
        aria-label="View product details"
        className="merchant-table-action"
        href={`/merchant/products/${encodeURIComponent(id)}`}
      >
        <Eye aria-hidden="true" size={15} /> View
      </Link>
      {canManage && <>
      <Link
        aria-label="Edit product"
        className="merchant-table-action"
        href={`/merchant/products/${encodeURIComponent(id)}/edit`}
      >
        Edit
      </Link>
      <button
        className="merchant-table-action"
        disabled={busy}
        onClick={() => setArchived(!archived)}
        type="button"
      >
        {archived ? "Restore" : "Archive"}
      </button>
      {confirming ? (
        <>
          <button
            className="merchant-table-action is-danger"
            disabled={busy}
            onClick={deleteProduct}
            type="button"
          >
            {busy ? "Deleting…" : "Confirm delete"}
          </button>
          <button
            className="merchant-table-action is-cancel"
            disabled={busy}
            onClick={() => setConfirming(false)}
            type="button"
          >
            Keep
          </button>
        </>
      ) : (
        <button
          className="merchant-table-action is-danger"
          onClick={() => setConfirming(true)}
          type="button"
        >
          Delete
        </button>
      )}
      </>}
    </span>
  );
}
