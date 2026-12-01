"use client";

import { useState, type FormEvent } from "react";

export type BrandingSettings = {
  mainLogoUrl: string;
  darkLogoUrl: string;
  faviconUrl: string;
  loginLogoUrl: string;
  emailLogoUrl: string;
  footerText: string;
};

export default function BrandingSettingsForm({
  settings,
}: {
  settings: BrandingSettings;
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
      const response = await fetch("/api/super-admin/settings/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: BrandingSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Branding settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Branding settings saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Branding settings could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  function update(field: keyof BrandingSettings, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        {([
          ["mainLogoUrl", "Main logo URL"],
          ["darkLogoUrl", "Dark logo URL"],
          ["faviconUrl", "Favicon URL"],
          ["loginLogoUrl", "Login page logo URL"],
          ["emailLogoUrl", "Email logo URL"],
        ] as [keyof BrandingSettings, string][]).map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              maxLength={500}
              onChange={(event) => update(field, event.target.value)}
              required
              value={values[field]}
            />
          </label>
        ))}
        <label>
          Footer information
          <input
            maxLength={300}
            onChange={(event) => update("footerText", event.target.value)}
            required
            value={values.footerText}
          />
        </label>
      </div>
      <div className="super-admin-theme-preview">
        <aside />
        <div>
          <img
            alt="Main logo preview"
            height={52}
            src={values.mainLogoUrl || "/ilphotox-shop-logo.png"}
            width={52}
          />
          <strong>ILPhotoX Shop branding preview</strong>
          <span>{values.footerText}</span>
        </div>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save branding settings"}
        </button>
      </div>
    </form>
  );
}
