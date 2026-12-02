"use client";

import { useState, type FormEvent } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

type ProductReviewFormProps = {
  productId: string;
  productName: string;
  initialReview: { rating: number; comment: string | null } | null;
};

export default function ProductReviewForm({
  productId,
  productName,
  initialReview,
}: ProductReviewFormProps) {
  const notify = useToast();
  const [rating, setRating] = useState(
    initialReview ? String(initialReview.rating) : "",
  );
  const [comment, setComment] = useState(initialReview?.comment ?? "");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [saved, setSaved] = useState(Boolean(initialReview));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/products/${encodeURIComponent(productId)}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating: Number(rating),
            comment,
            ...(photoDataUrl ? { photoDataUrl } : {}),
          }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "The review could not be saved";
        setError(message);
        return;
      }
      setSaved(true);
      notify("Your review has been saved.", "success");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="customer-product-review-form" onSubmit={submitReview}>
      <h3>{productName}</h3>
      <label>
        Rating
        <select
          required
          value={rating}
          onChange={(event) => setRating(event.target.value)}
        >
          <option value="">Choose a rating</option>
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} {value === 1 ? "star" : "stars"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Comment (optional)
        <textarea
          maxLength={2000}
          rows={3}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </label>
      <label>
        Review photo (optional)
        <input
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) {
              setPhotoDataUrl("");
              return;
            }
            if (file.size > 2_000_000) {
              setError("Review photo must be 2 MB or smaller.");
              event.target.value = "";
              return;
            }
            const reader = new FileReader();
            reader.onload = () => setPhotoDataUrl(String(reader.result ?? ""));
            reader.readAsDataURL(file);
          }}
          type="file"
        />
      </label>
      {photoDataUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt="Selected review"
          className="customer-review-photo-preview"
          src={photoDataUrl}
        />
      )}
      <button disabled={saving || !rating} type="submit">
        {saving ? "Saving…" : saved ? "Update review" : "Submit review"}
      </button>
    </form>
  );
}
