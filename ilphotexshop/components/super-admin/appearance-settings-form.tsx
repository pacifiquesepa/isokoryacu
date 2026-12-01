"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

export type AppearanceSettings = {
  appearanceMode: "light" | "dark";
  primaryColor: string;
  secondaryColor: string;
  sidebarColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: "Geist" | "Arial" | "Verdana" | "Georgia";
  fontSize: number;
  buttonStyle: "rounded" | "pill" | "square";
  borderRadius: number;
};

function applyAppearance(values: AppearanceSettings) {
  const root = document.documentElement;
  root.dataset.theme = values.appearanceMode;
  root.style.setProperty("--primary", values.primaryColor);
  root.style.setProperty("--accent", values.secondaryColor);
  root.style.setProperty("--sidebar-bg", values.sidebarColor);
  root.style.setProperty("--background", values.backgroundColor);
  root.style.setProperty("--text-primary", values.textColor);
  root.style.setProperty("--radius-md", `${values.borderRadius}px`);
  root.style.setProperty("--radius-lg", `${values.borderRadius + 4}px`);
  root.style.setProperty("--font-sans", `${values.fontFamily}, sans-serif`);
  root.style.fontSize = `${values.fontSize}px`;
  root.dataset.buttonStyle = values.buttonStyle;
  root.dataset.borderRadius = String(values.borderRadius);
}

export default function AppearanceSettingsForm({
  settings,
}: {
  settings: AppearanceSettings;
}) {
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    applyAppearance(values);
  }, [values]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/appearance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: AppearanceSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Appearance settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Appearance settings saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Appearance settings could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  const previewStyle = {
    "--preview-primary": values.primaryColor,
    "--preview-secondary": values.secondaryColor,
    "--preview-sidebar": values.sidebarColor,
    "--preview-background": values.backgroundColor,
  } as CSSProperties;

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          Appearance
          <select
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                appearanceMode: event.target.value as "light" | "dark",
              }))
            }
            value={values.appearanceMode}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label>Primary color<input type="color" value={values.primaryColor} onChange={(event) => setValues((current) => ({ ...current, primaryColor: event.target.value }))} /></label>
        <label>Secondary color<input type="color" value={values.secondaryColor} onChange={(event) => setValues((current) => ({ ...current, secondaryColor: event.target.value }))} /></label>
        <label>Sidebar color<input type="color" value={values.sidebarColor} onChange={(event) => setValues((current) => ({ ...current, sidebarColor: event.target.value }))} /></label>
        <label>Background color<input type="color" value={values.backgroundColor} onChange={(event) => setValues((current) => ({ ...current, backgroundColor: event.target.value }))} /></label>
        <label>Text color<input type="color" value={values.textColor} onChange={(event) => setValues((current) => ({ ...current, textColor: event.target.value }))} /></label>
        <label>
          Font family
          <select value={values.fontFamily} onChange={(event) => setValues((current) => ({ ...current, fontFamily: event.target.value as AppearanceSettings["fontFamily"] }))}>
            <option value="Geist">Geist</option>
            <option value="Arial">Arial</option>
            <option value="Verdana">Verdana</option>
            <option value="Georgia">Georgia</option>
          </select>
        </label>
        <label>
          Base font size
          <input type="number" min={12} max={18} value={values.fontSize} onChange={(event) => setValues((current) => ({ ...current, fontSize: Number(event.target.value) }))} />
        </label>
        <label>
          Button style
          <select value={values.buttonStyle} onChange={(event) => setValues((current) => ({ ...current, buttonStyle: event.target.value as AppearanceSettings["buttonStyle"] }))}>
            <option value="rounded">Rounded</option>
            <option value="pill">Pill</option>
            <option value="square">Square</option>
          </select>
        </label>
        <label>
          Border radius
          <input type="range" min={0} max={24} value={values.borderRadius} onChange={(event) => setValues((current) => ({ ...current, borderRadius: Number(event.target.value) }))} />
          <span>{values.borderRadius}px</span>
        </label>
      </div>

      <div className="super-admin-theme-preview" style={previewStyle}>
        <aside />
        <div>
          <strong>Theme preview</strong>
          <span>Primary and secondary colors</span>
          <button type="button">Preview button</button>
        </div>
      </div>

      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save appearance settings"}
        </button>
      </div>
    </form>
  );
}
