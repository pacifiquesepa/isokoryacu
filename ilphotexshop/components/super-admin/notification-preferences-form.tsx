"use client";

import { useState, type FormEvent } from "react";

export type NotificationPreferences = {
  notificationEmail: boolean;
  notificationInApp: boolean;
  securityAlertsEmail: boolean;
};

export default function NotificationPreferencesForm({
  preferences,
}: {
  preferences: NotificationPreferences;
}) {
  const [values, setValues] = useState(preferences);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/account/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { preference?: NotificationPreferences; error?: string }
        | null;
      if (!response.ok || !payload?.preference) {
        throw new Error(payload?.error || "Preferences could not be saved.");
      }
      setValues(payload.preference);
      setNotice("Notification preferences saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Preferences could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          <input
            checked={values.notificationInApp}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                notificationInApp: event.target.checked,
              }))
            }
            type="checkbox"
          />
          In-app notifications
        </label>
        <label>
          <input
            checked={values.notificationEmail}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                notificationEmail: event.target.checked,
              }))
            }
            type="checkbox"
          />
          Email notifications
        </label>
        <label>
          <input
            checked={values.securityAlertsEmail}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                securityAlertsEmail: event.target.checked,
              }))
            }
            type="checkbox"
          />
          Security alerts by email
        </label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save preferences"}
        </button>
      </div>
    </form>
  );
}
