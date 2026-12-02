"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shared/toast-provider";

export default function FeaturedProductRequestManager({
  products,
}: {
  products: { id: string; name: string }[];
}) {
  const router = useRouter();
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/seller/marketing/featured-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: String(form.get("productId") ?? ""),
          reason: String(form.get("reason") ?? "") || undefined,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Request could not be submitted.");
      event.currentTarget.reset();
      notify("Featured product request sent for Super Admin review.", "success");
      router.refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Request could not be submitted.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!products.length) {
    return (
      <div className="merchant-empty-state">
        <strong>No eligible products</strong>
        <span>Only published products that are not already featured can be requested.</span>
      </div>
    );
  }

  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label>
        <span>Product</span>
        <select name="productId" required defaultValue="">
          <option value="" disabled>Select a published product</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>{product.name}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Reason for request</span>
        <textarea maxLength={1000} name="reason" rows={3} />
      </label>
      <div className="merchant-form-actions">
        <button className="merchant-primary-action" disabled={busy} type="submit">
          {busy ? "Sending…" : "Request featured placement"}
        </button>
      </div>
    </form>
  );
}
