"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

type WishlistActionsProps = {
  productId: string;
  productName: string;
  stockQuantity: number;
};

export default function WishlistActions({
  productId,
  productName,
  stockQuantity,
}: WishlistActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useToastStatus(error, notice);

  async function removeFavorite() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/products/${encodeURIComponent(productId)}/favorite`,
        { method: "PUT", cache: "no-store" },
      );
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Wishlist could not be updated.");
      setNotice("Removed from wishlist.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Wishlist could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  function addToBrowserCart(buyNow = false) {
    setError("");
    setNotice("");
    if (stockQuantity < 1) {
      setError("This product is currently out of stock.");
      return;
    }
    try {
      const key = "ilphotox-cart";
      const saved = window.localStorage.getItem(key);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      const entries = Array.isArray(parsed)
        ? parsed.filter(
            (entry): entry is { productId: string; quantity: number } =>
              Boolean(
                entry &&
                  typeof entry === "object" &&
                  "productId" in entry &&
                  typeof entry.productId === "string" &&
                  "quantity" in entry &&
                  typeof entry.quantity === "number",
              ),
          )
        : [];
      const existing = entries.find((entry) => entry.productId === productId);
      const quantity = existing
        ? Math.min(existing.quantity + 1, stockQuantity)
        : 1;
      const next = existing
        ? entries.map((entry) =>
            entry.productId === productId ? { ...entry, quantity } : entry,
          )
        : [...entries, { productId, quantity }];
      window.localStorage.setItem(key, JSON.stringify(next));
      setNotice(buyNow ? "Added. Opening checkout…" : "Added to cart.");
      if (buyNow) window.location.href = "/checkout";
    } catch {
      setError("The cart could not be updated in this browser.");
    }
  }

  return (
    <div className="customer-wishlist-actions">
      <button
        className="customer-order-view"
        disabled={busy}
        onClick={removeFavorite}
        type="button"
      >
        Remove
      </button>
      <button
        className="customer-order-view"
        disabled={stockQuantity < 1}
        onClick={() => addToBrowserCart(false)}
        type="button"
      >
        Add to cart
      </button>
      <button
        className="customer-dashboard-primary"
        disabled={stockQuantity < 1}
        onClick={() => addToBrowserCart(true)}
        type="button"
      >
        Buy now
      </button>
      <Link className="customer-order-view" href={`/?view=${encodeURIComponent(productId)}#product-${encodeURIComponent(productId)}`}>
        View
      </Link>
      <span className="sr-only">{productName}</span>
    </div>
  );
}
