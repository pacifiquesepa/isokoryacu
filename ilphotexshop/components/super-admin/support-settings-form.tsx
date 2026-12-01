"use client";

import { useState, type FormEvent } from "react";

export type SupportSettings = {
  supportPhone: string;
  supportEmail: string;
  whatsappNumber: string;
  liveChatEnabled: boolean;
  supportHours: string;
  helpCenterUrl: string;
};

export default function SupportSettingsForm({
  settings,
}: {
  settings: SupportSettings;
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
      const response = await fetch("/api/super-admin/settings/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: SupportSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Support settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Support contact settings saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Support settings could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          Support phone
          <input
            maxLength={32}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                supportPhone: event.target.value,
              }))
            }
            required
            type="tel"
            value={values.supportPhone}
          />
        </label>
        <label>
          Support email
          <input
            maxLength={254}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                supportEmail: event.target.value,
              }))
            }
            required
            type="email"
            value={values.supportEmail}
          />
        </label>
        <label>
          WhatsApp number
          <input
            maxLength={32}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                whatsappNumber: event.target.value.replace(/^\+/, "").replace(/[^\d ()-]/g, ""),
              }))
            }
            required
            value={values.whatsappNumber}
          />
          <small>Use international digits without the + sign.</small>
        </label>
        <label>
          Support working hours
          <input
            maxLength={160}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                supportHours: event.target.value,
              }))
            }
            required
            value={values.supportHours}
          />
        </label>
        <label>
          Help center URL
          <input
            maxLength={500}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                helpCenterUrl: event.target.value,
              }))
            }
            required
            value={values.helpCenterUrl}
          />
        </label>
        <label>
          <input
            checked={values.liveChatEnabled}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                liveChatEnabled: event.target.checked,
              }))
            }
            type="checkbox"
          />
          Enable live support chat
        </label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save support settings"}
        </button>
      </div>
    </form>
  );
}
