"use client";

import { useState, type FormEvent } from "react";

export type SecuritySettings = {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  passwordMinLength: number;
  sessionLifetimeHours: number;
  loginMaxAttempts: number;
};

export default function SecuritySettingsForm({
  settings,
}: {
  settings: SecuritySettings;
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
      const response = await fetch("/api/super-admin/settings/security", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: SecuritySettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Security settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Security settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Security settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label><input checked={values.maintenanceMode} onChange={(event) => setValues((current) => ({ ...current, maintenanceMode: event.target.checked }))} type="checkbox" /> Maintenance mode</label>
        <label>
          Maintenance message
          <textarea maxLength={500} minLength={3} onChange={(event) => setValues((current) => ({ ...current, maintenanceMessage: event.target.value }))} value={values.maintenanceMessage} />
        </label>
        <label>Minimum password length<input type="number" min={8} max={32} value={values.passwordMinLength} onChange={(event) => setValues((current) => ({ ...current, passwordMinLength: Number(event.target.value) }))} /></label>
        <label>Session lifetime (hours)<input type="number" min={1} max={168} value={values.sessionLifetimeHours} onChange={(event) => setValues((current) => ({ ...current, sessionLifetimeHours: Number(event.target.value) }))} /></label>
        <label>Login attempts before lockout<input type="number" min={3} max={20} value={values.loginMaxAttempts} onChange={(event) => setValues((current) => ({ ...current, loginMaxAttempts: Number(event.target.value) }))} /></label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save security settings"}</button>
      </div>
    </form>
  );
}
