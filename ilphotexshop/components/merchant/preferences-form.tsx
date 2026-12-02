"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

type MerchantPreferences = {
  notificationEmail: boolean;
  notificationInApp: boolean;
  notificationWhatsapp: boolean;
  appearance: "light" | "dark" | "system";
  language: "en" | "fr" | "rw";
};

type PreferenceSection = "notifications" | "appearance" | "language" | "email";

const defaults: MerchantPreferences = {
  notificationEmail: true,
  notificationInApp: true,
  notificationWhatsapp: false,
  appearance: "system",
  language: "en",
};

function isMerchantPreferences(value: unknown): value is MerchantPreferences {
  if (!value || typeof value !== "object") return false;
  const preference = value as Record<string, unknown>;
  return (
    typeof preference.notificationEmail === "boolean" &&
    typeof preference.notificationInApp === "boolean" &&
    typeof preference.notificationWhatsapp === "boolean" &&
    (preference.appearance === "light" ||
      preference.appearance === "dark" ||
      preference.appearance === "system") &&
    (preference.language === "en" ||
      preference.language === "fr" ||
      preference.language === "rw")
  );
}

function applyPreference(section: PreferenceSection, values: MerchantPreferences) {
  if (section === "appearance") {
    document.querySelector<HTMLElement>(".merchant-app")?.setAttribute(
      "data-appearance",
      values.appearance,
    );
  }
  if (section === "language") {
    document.documentElement.dataset.merchantLanguage = values.language;
    document.documentElement.lang = values.language;
  }
}

export default function MerchantPreferencesForm({
  section,
}: {
  section: PreferenceSection;
}) {
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [values, setValues] = useState<MerchantPreferences>(defaults);
  useToastStatus(error, notice);

  useEffect(() => {
    fetch("/api/seller/preferences", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Preferences could not be loaded.");
        const data: unknown = await response.json();
        if (!isMerchantPreferences(data)) {
          throw new Error("The saved preferences have an invalid format.");
        }
        setValues(data);
        applyPreference(section, data);
      })
      .catch((caught) => setLoadError(caught instanceof Error ? caught.message : "Preferences could not be loaded."))
      .finally(() => setBusy(false));
  }, [section]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const preferenceUpdate: Partial<MerchantPreferences> =
      section === "notifications"
        ? { notificationInApp: values.notificationInApp }
        : section === "email"
          ? { notificationEmail: values.notificationEmail }
          : section === "appearance"
            ? { appearance: values.appearance }
            : { language: values.language };
    try {
      const response = await fetch("/api/seller/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferenceUpdate),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Preferences could not be saved.");
      if (!isMerchantPreferences(result)) {
        throw new Error("The saved preferences have an invalid format.");
      }
      setValues(result);
      applyPreference(section, result);
      window.dispatchEvent(new Event("merchant-preferences-updated"));
      setNotice("Preferences saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Preferences could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="merchant-form-grid" onSubmit={save}>
      {section === "notifications" && (
        <fieldset>
          <legend>Workspace alerts</legend>
          <label>
            <input
              checked={values.notificationInApp}
              onChange={(event) =>
                setValues((current) => ({ ...current, notificationInApp: event.target.checked }))
              }
              type="checkbox"
            />{" "}
            In-app order notifications
          </label>
          <p className="merchant-form-hint">
            Email delivery is controlled separately under Email Preferences.
          </p>
        </fieldset>
      )}
      {section === "email" && (
        <fieldset>
          <legend>Order email updates</legend>
          <label>
            <input
              checked={values.notificationEmail}
              onChange={(event) =>
                setValues((current) => ({ ...current, notificationEmail: event.target.checked }))
              }
              type="checkbox"
            />{" "}
            Send order updates to the merchant account email
          </label>
          <p className="merchant-form-hint">
            Delivery requires email to be configured by the platform administrator.
          </p>
        </fieldset>
      )}
      {section === "appearance" && (
        <label>
          Dashboard appearance
          <select
            value={values.appearance}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                appearance: event.target.value as MerchantPreferences["appearance"],
              }))
            }
          >
            <option value="system">Use system setting</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      )}
      {section === "language" && (
        <>
          <label>
            Merchant language
            <select
              value={values.language}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  language: event.target.value as MerchantPreferences["language"],
                }))
              }
            >
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="rw">Ikinyarwanda</option>
            </select>
          </label>
          <p className="merchant-form-hint">
            This sets the page language metadata and translates merchant order notifications.
            Dashboard labels are not yet translated.
          </p>
        </>
      )}
      <div className="merchant-form-actions">
        <button className="merchant-primary-action" disabled={busy} type="submit">
          {busy ? "Saving…" : "Save preferences"}
        </button>
      </div>
      {loadError && <p className="merchant-form-error" role="alert">{loadError}</p>}
    </form>
  );
}
