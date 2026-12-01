"use client";

import { useState, type FormEvent } from "react";

export type EmailSettings = {
  emailEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpFromName: string;
  smtpFromEmail: string;
};

export default function EmailSettingsForm({
  settings,
  adminEmail,
}: {
  settings: EmailSettings;
  adminEmail: string;
}) {
  const [values, setValues] = useState(settings);
  const [testRecipient, setTestRecipient] = useState(adminEmail);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/email", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: EmailSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Email settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Email settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Email settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: testRecipient }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { sent?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.sent) {
        throw new Error(payload?.error || "Test email could not be sent.");
      }
      setNotice("Test email sent successfully.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Test email could not be sent.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label><input checked={values.emailEnabled} onChange={(event) => setValues((current) => ({ ...current, emailEnabled: event.target.checked }))} type="checkbox" /> Enable email delivery</label>
        <label>SMTP host<input maxLength={255} minLength={3} required value={values.smtpHost} onChange={(event) => setValues((current) => ({ ...current, smtpHost: event.target.value }))} /></label>
        <label>SMTP port<input type="number" min={1} max={65535} required value={values.smtpPort} onChange={(event) => setValues((current) => ({ ...current, smtpPort: Number(event.target.value) }))} /></label>
        <label><input checked={values.smtpSecure} onChange={(event) => setValues((current) => ({ ...current, smtpSecure: event.target.checked }))} type="checkbox" /> Use SSL/TLS</label>
        <label>SMTP username<input maxLength={254} value={values.smtpUser} onChange={(event) => setValues((current) => ({ ...current, smtpUser: event.target.value }))} /></label>
        <label>From name<input maxLength={100} required value={values.smtpFromName} onChange={(event) => setValues((current) => ({ ...current, smtpFromName: event.target.value }))} /></label>
        <label>From email<input type="email" maxLength={254} required value={values.smtpFromEmail} onChange={(event) => setValues((current) => ({ ...current, smtpFromEmail: event.target.value }))} /></label>
      </div>
      <div className="super-admin-data-note" role="note">
        SMTP password remains server secret `SMTP_PASSWORD` and is never displayed or stored in audit details.
      </div>
      <div className="super-admin-profile-form-grid">
        <label>Test recipient<input type="email" maxLength={254} value={testRecipient} onChange={(event) => setTestRecipient(event.target.value)} /></label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button type="button" disabled={testing || !testRecipient} onClick={sendTest}>{testing ? "Sending…" : "Send test email"}</button>
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save email settings"}</button>
      </div>
    </form>
  );
}
