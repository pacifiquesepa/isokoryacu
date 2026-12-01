"use client";

import { useState, type FormEvent } from "react";

export type PaymentSettings = {
  taxEnabled: boolean;
  taxRateBasisPoints: number;
  platformCommissionBasisPoints: number;
  settlementSchedule: "daily" | "weekly" | "monthly";
  refundsEnabled: boolean;
  refundDeadlineDays: number;
};

export default function PaymentSettingsForm({
  settings,
}: {
  settings: PaymentSettings;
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
      const response = await fetch("/api/super-admin/settings/payment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: PaymentSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Payment settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Payment settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Payment settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label><input checked={values.taxEnabled} onChange={(event) => setValues((current) => ({ ...current, taxEnabled: event.target.checked }))} type="checkbox" /> Enable tax configuration</label>
        <label>Tax rate (%)<input type="number" min={0} max={50} step="0.01" value={(values.taxRateBasisPoints / 100).toString()} onChange={(event) => setValues((current) => ({ ...current, taxRateBasisPoints: Math.round(Number(event.target.value) * 100) }))} /></label>
        <label>Default platform commission (%)<input type="number" min={0} max={100} step="0.01" value={(values.platformCommissionBasisPoints / 100).toString()} onChange={(event) => setValues((current) => ({ ...current, platformCommissionBasisPoints: Math.round(Number(event.target.value) * 100) }))} /></label>
        <label>
          Settlement schedule
          <select value={values.settlementSchedule} onChange={(event) => setValues((current) => ({ ...current, settlementSchedule: event.target.value as PaymentSettings["settlementSchedule"] }))}>
            <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </select>
        </label>
        <label><input checked={values.refundsEnabled} onChange={(event) => setValues((current) => ({ ...current, refundsEnabled: event.target.checked }))} type="checkbox" /> Allow refund requests</label>
        <label>Refund deadline (days)<input type="number" min={0} max={365} value={values.refundDeadlineDays} onChange={(event) => setValues((current) => ({ ...current, refundDeadlineDays: Number(event.target.value) }))} /></label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save payment settings"}</button>
      </div>
    </form>
  );
}
