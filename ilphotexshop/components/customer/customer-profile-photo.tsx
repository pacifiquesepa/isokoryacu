"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

type CustomerProfilePhotoProps = {
  hasPhoto: boolean;
  name: string;
};

export default function CustomerProfilePhoto({
  hasPhoto,
  name,
}: CustomerProfilePhotoProps) {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const notify = useToast();
  useToastStatus(error);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    setError("");
    setSelectedFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  }

  async function savePhoto() {
    if (!selectedFile) return;
    setBusy(true);
    setError("");
    const formData = new FormData();
    formData.set("photo", selectedFile);
    try {
      const response = await fetch("/api/account/profile/photo", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Profile photo could not be updated.");
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setPhotoVersion((version) => version + 1);
      notify("Profile photo updated.", "success");
      router.refresh();
    } catch (caught) {
      console.error("Could not update customer profile photo", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Profile photo could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/profile/photo", {
        method: "DELETE",
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Profile photo could not be removed.");
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setPhotoVersion((version) => version + 1);
      notify("Profile photo removed.", "success");
      router.refresh();
    } catch (caught) {
      console.error("Could not remove customer profile photo", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Profile photo could not be removed.",
      );
    } finally {
      setBusy(false);
    }
  }

  const photoUrl = previewUrl
    ?? (hasPhoto
      ? `/api/account/profile/photo?v=${photoVersion}`
      : null);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="customer-profile-photo">
      <div className="customer-profile-avatar" aria-label="Profile photo">
        {photoUrl ? (
          <Image
            alt={`${name}'s profile`}
            height={88}
            src={photoUrl}
            unoptimized
            width={88}
          />
        ) : (
          <span aria-hidden="true">{initials || "C"}</span>
        )}
      </div>
      <div className="customer-profile-photo-controls">
        <strong>Profile photo</strong>
        <span>JPG, PNG or WebP · up to 5 MB</span>
        <label className="customer-profile-photo-select">
          Choose photo
          <input
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={choosePhoto}
            type="file"
          />
        </label>
        {selectedFile && (
          <button disabled={busy} onClick={savePhoto} type="button">
            {busy ? "Saving…" : "Save photo"}
          </button>
        )}
        {!selectedFile && hasPhoto && (
          <button
            className="is-secondary"
            disabled={busy}
            onClick={removePhoto}
            type="button"
          >
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}
