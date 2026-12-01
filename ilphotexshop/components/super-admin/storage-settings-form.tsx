"use client";

import { useState, type FormEvent } from "react";

export type StorageSettings = {
  storageProvider: "database" | "local";
  maxProductImageMb: number;
  maxKycDocumentMb: number;
  maxPaymentProofMb: number;
  cacheEnabled: boolean;
  cacheDefaultTtlSeconds: number;
};

export default function StorageSettingsForm({
  settings,
}: {
  settings: StorageSettings;
}) {
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/storage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: StorageSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Storage settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Storage and cache settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Storage settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          Storage provider
          <select value={values.storageProvider} onChange={(event) => setValues((current) => ({ ...current, storageProvider: event.target.value as "database" | "local" }))}>
            <option value="database">PostgreSQL database</option>
            <option value="local">Local application storage</option>
          </select>
        </label>
        <label>Maximum product image (MB)<input type="number" min={1} max={20} value={values.maxProductImageMb} onChange={(event) => setValues((current) => ({ ...current, maxProductImageMb: Number(event.target.value) }))} /></label>
        <label>Maximum KYC document (MB)<input type="number" min={1} max={20} value={values.maxKycDocumentMb} onChange={(event) => setValues((current) => ({ ...current, maxKycDocumentMb: Number(event.target.value) }))} /></label>
        <label>Maximum payment proof (MB)<input type="number" min={1} max={20} value={values.maxPaymentProofMb} onChange={(event) => setValues((current) => ({ ...current, maxPaymentProofMb: Number(event.target.value) }))} /></label>
        <label><input checked={values.cacheEnabled} onChange={(event) => setValues((current) => ({ ...current, cacheEnabled: event.target.checked }))} type="checkbox" /> Enable Redis cache use</label>
        <label>Default cache TTL (seconds)<input type="number" min={30} max={86400} value={values.cacheDefaultTtlSeconds} onChange={(event) => setValues((current) => ({ ...current, cacheDefaultTtlSeconds: Number(event.target.value) }))} /></label>
      </div>
      <div className="super-admin-data-note" role="note">
        Local storage is exposed only as a deployment mode; database storage remains
        authoritative for private documents unless a managed object provider is connected.
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save storage settings"}</button>
      </div>
    </form>
  );
}
