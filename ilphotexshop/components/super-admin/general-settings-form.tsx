"use client";

import { useState, type FormEvent } from "react";

export type GeneralSettings = {
  systemName: string;
  defaultLocale: "en" | "fr" | "rw";
  timezone: string;
  currency: "RWF" | "USD" | "EUR";
  dateFormat: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
};

export default function GeneralSettingsForm({
  settings,
}: {
  settings: GeneralSettings;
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
      const response = await fetch("/api/super-admin/settings/general", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: GeneralSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "General settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("General system settings saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "General system settings could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          System name
          <input
            maxLength={100}
            minLength={2}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                systemName: event.target.value,
              }))
            }
            required
            value={values.systemName}
          />
        </label>
        <label>
          Default language
          <select
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                defaultLocale: event.target.value as GeneralSettings["defaultLocale"],
              }))
            }
            value={values.defaultLocale}
          >
            <option value="en">English</option>
            <option value="fr">French</option>
            <option value="rw">Kinyarwanda</option>
          </select>
        </label>
        <label>
          Default timezone
          <input
            maxLength={64}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                timezone: event.target.value,
              }))
            }
            required
            value={values.timezone}
          />
        </label>
        <label>
          Default currency
          <select
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                currency: event.target.value as GeneralSettings["currency"],
              }))
            }
            value={values.currency}
          >
            <option value="RWF">RWF</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </label>
        <label>
          Date format
          <select
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                dateFormat: event.target.value as GeneralSettings["dateFormat"],
              }))
            }
            value={values.dateFormat}
          >
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          </select>
        </label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save general settings"}
        </button>
      </div>
    </form>
  );
}
