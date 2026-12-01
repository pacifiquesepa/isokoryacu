"use client";

import { useMemo, useState, type FormEvent } from "react";

export type TaxSettings = {
  taxEnabled: boolean;
  taxName: string;
  taxRegistrationNumber: string;
  taxRateBasisPoints: number;
  taxInclusivePricing: boolean;
};

export default function TaxSettingsForm({ settings }: { settings: TaxSettings }) {
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const preview = useMemo(() => {
    const base = 100_000;
    const rate = values.taxRateBasisPoints / 10_000;
    const tax = values.taxEnabled
      ? values.taxInclusivePricing
        ? Math.round(base - base / (1 + rate))
        : Math.round(base * rate)
      : 0;
    const total = values.taxInclusivePricing ? base : base + tax;
    return { tax, total };
  }, [values]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/tax", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: TaxSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Tax settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Tax settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Tax settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label><input checked={values.taxEnabled} onChange={(event) => setValues((current) => ({ ...current, taxEnabled: event.target.checked }))} type="checkbox" /> Enable tax calculation</label>
        <label>Tax name<input maxLength={40} minLength={2} required value={values.taxName} onChange={(event) => setValues((current) => ({ ...current, taxName: event.target.value }))} /></label>
        <label>Tax registration number<input maxLength={64} value={values.taxRegistrationNumber} onChange={(event) => setValues((current) => ({ ...current, taxRegistrationNumber: event.target.value }))} /></label>
        <label>Tax rate (%)<input type="number" min={0} max={50} step="0.01" value={(values.taxRateBasisPoints / 100).toString()} onChange={(event) => setValues((current) => ({ ...current, taxRateBasisPoints: Math.round(Number(event.target.value) * 100) }))} /></label>
        <label><input checked={values.taxInclusivePricing} onChange={(event) => setValues((current) => ({ ...current, taxInclusivePricing: event.target.checked }))} type="checkbox" /> Tax included in displayed prices</label>
      </div>
      <div className="super-admin-theme-preview"><aside /><div><strong>{values.taxName || "Tax"} preview</strong><span>Tax: {preview.tax.toLocaleString("en-RW")} RWF</span><strong>Total: {preview.total.toLocaleString("en-RW")} RWF</strong></div></div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save tax settings"}</button>
      </div>
    </form>
  );
}
