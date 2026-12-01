"use client";

import { useState, type FormEvent } from "react";

export type SmsSettings = {
  smsEnabled: boolean;
  smsProvider: "generic" | "twilio" | "africastalking";
  smsApiBaseUrl: string;
  smsSenderName: string;
};

export default function SmsSettingsForm({
  settings,
  adminPhone,
}: {
  settings: SmsSettings;
  adminPhone: string;
}) {
  const [values, setValues] = useState(settings);
  const [testRecipient, setTestRecipient] = useState(adminPhone);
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
      const response = await fetch("/api/super-admin/settings/sms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: SmsSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "SMS settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("SMS settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "SMS settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/sms/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: testRecipient }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { sent?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.sent) {
        throw new Error(payload?.error || "Test SMS could not be sent.");
      }
      setNotice("Test SMS sent successfully.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Test SMS could not be sent.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label><input checked={values.smsEnabled} onChange={(event) => setValues((current) => ({ ...current, smsEnabled: event.target.checked }))} type="checkbox" /> Enable SMS campaigns</label>
        <label>
          SMS provider
          <select value={values.smsProvider} onChange={(event) => setValues((current) => ({ ...current, smsProvider: event.target.value as SmsSettings["smsProvider"] }))}>
            <option value="generic">Generic HTTPS API</option>
            <option value="twilio">Twilio-compatible API</option>
            <option value="africastalking">Africa&apos;s Talking-compatible API</option>
          </select>
        </label>
        <label>API base URL<input type="url" maxLength={500} placeholder="https://sms-provider.example/v1/messages" value={values.smsApiBaseUrl} onChange={(event) => setValues((current) => ({ ...current, smsApiBaseUrl: event.target.value }))} /></label>
        <label>Sender name<input minLength={2} maxLength={40} required value={values.smsSenderName} onChange={(event) => setValues((current) => ({ ...current, smsSenderName: event.target.value }))} /></label>
        <label>Test recipient<input minLength={7} maxLength={32} value={testRecipient} onChange={(event) => setTestRecipient(event.target.value)} /></label>
      </div>
      <div className="super-admin-data-note" role="note">
        Provider credentials remain in `SMS_API_KEY` and are never shown or stored in audit details.
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button type="button" disabled={testing || !testRecipient} onClick={sendTest}>{testing ? "Sending…" : "Send test SMS"}</button>
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save SMS settings"}</button>
      </div>
    </form>
  );
}
