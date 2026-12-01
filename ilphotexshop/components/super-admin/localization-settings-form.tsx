"use client";

import { useEffect, useState, type FormEvent } from "react";

type Locale = "en" | "fr" | "rw";
export type LocalizationSettings = {
  defaultLocale: Locale;
  supportedLocales: Locale[];
  localeSelectorEnabled: boolean;
  numberLocale: "en-RW" | "fr-RW" | "rw-RW";
};

const localeNames: Record<Locale, string> = {
  en: "English",
  fr: "French",
  rw: "Kinyarwanda",
};

export default function LocalizationSettingsForm({
  settings,
}: {
  settings: LocalizationSettings;
}) {
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.documentElement.lang = values.defaultLocale;
  }, [values.defaultLocale]);

  function toggleLocale(locale: Locale) {
    setValues((current) => {
      const exists = current.supportedLocales.includes(locale);
      const supportedLocales = exists
        ? current.supportedLocales.filter((item) => item !== locale)
        : [...current.supportedLocales, locale];
      return {
        ...current,
        supportedLocales,
        defaultLocale: supportedLocales.includes(current.defaultLocale)
          ? current.defaultLocale
          : supportedLocales[0] ?? "en",
      };
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/localization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: LocalizationSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Localization settings could not be saved.");
      }
      setValues({
        ...payload.settings,
        supportedLocales: payload.settings.supportedLocales as Locale[],
      });
      setNotice("Language and localization settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Localization settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          Default language
          <select
            value={values.defaultLocale}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                defaultLocale: event.target.value as Locale,
              }))
            }
          >
            {values.supportedLocales.map((locale) => (
              <option key={locale} value={locale}>{localeNames[locale]}</option>
            ))}
          </select>
        </label>
        <label>
          Number locale
          <select
            value={values.numberLocale}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                numberLocale: event.target.value as LocalizationSettings["numberLocale"],
              }))
            }
          >
            <option value="en-RW">English (Rwanda)</option>
            <option value="fr-RW">French (Rwanda)</option>
            <option value="rw-RW">Kinyarwanda (Rwanda)</option>
          </select>
        </label>
        <fieldset>
          <legend>Enabled languages</legend>
          {(["en", "fr", "rw"] as Locale[]).map((locale) => (
            <label key={locale}>
              <input
                checked={values.supportedLocales.includes(locale)}
                onChange={() => toggleLocale(locale)}
                type="checkbox"
              />
              {localeNames[locale]}
            </label>
          ))}
        </fieldset>
        <label>
          <input
            checked={values.localeSelectorEnabled}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                localeSelectorEnabled: event.target.checked,
              }))
            }
            type="checkbox"
          />
          Show language selector
        </label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy || values.supportedLocales.length === 0} type="submit">
          {busy ? "Saving…" : "Save localization settings"}
        </button>
      </div>
    </form>
  );
}
