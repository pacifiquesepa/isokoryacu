"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

export type TypographySettings = {
  fontFamily: "Geist" | "Arial" | "Verdana" | "Georgia";
  headingFontFamily: "Geist" | "Arial" | "Verdana" | "Georgia";
  fontSize: number;
  lineHeight: "compact" | "normal" | "relaxed";
  headingScale: "compact" | "balanced" | "large";
};

const lineHeights = { compact: 1.35, normal: 1.5, relaxed: 1.75 };
const headingScales = { compact: 1.12, balanced: 1.25, large: 1.4 };

export default function TypographySettingsForm({
  settings,
}: {
  settings: TypographySettings;
}) {
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--font-sans", `${values.fontFamily}, Arial, Helvetica, sans-serif`);
    root.style.setProperty("--font-heading", `${values.headingFontFamily}, serif`);
    root.style.setProperty("--line-height-platform", String(lineHeights[values.lineHeight]));
    root.style.setProperty("--heading-scale-platform", String(headingScales[values.headingScale]));
    root.style.fontSize = `${values.fontSize}px`;
  }, [values]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/typography", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: TypographySettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Typography settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Typography settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Typography settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const previewStyle = {
    fontFamily: `${values.fontFamily}, sans-serif`,
    fontSize: `${values.fontSize}px`,
    lineHeight: lineHeights[values.lineHeight],
  } as CSSProperties;

  const headingStyle = {
    fontFamily: `${values.headingFontFamily}, serif`,
    fontSize: `${values.fontSize * headingScales[values.headingScale] * 1.5}px`,
  } as CSSProperties;

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          Body font
          <select value={values.fontFamily} onChange={(event) => setValues((current) => ({ ...current, fontFamily: event.target.value as TypographySettings["fontFamily"] }))}>
            <option value="Geist">Geist</option><option value="Arial">Arial</option><option value="Verdana">Verdana</option><option value="Georgia">Georgia</option>
          </select>
        </label>
        <label>
          Heading font
          <select value={values.headingFontFamily} onChange={(event) => setValues((current) => ({ ...current, headingFontFamily: event.target.value as TypographySettings["headingFontFamily"] }))}>
            <option value="Geist">Geist</option><option value="Arial">Arial</option><option value="Verdana">Verdana</option><option value="Georgia">Georgia</option>
          </select>
        </label>
        <label>
          Base font size
          <input type="number" min={12} max={18} value={values.fontSize} onChange={(event) => setValues((current) => ({ ...current, fontSize: Number(event.target.value) }))} />
        </label>
        <label>
          Line height
          <select value={values.lineHeight} onChange={(event) => setValues((current) => ({ ...current, lineHeight: event.target.value as TypographySettings["lineHeight"] }))}>
            <option value="compact">Compact</option><option value="normal">Normal</option><option value="relaxed">Relaxed</option>
          </select>
        </label>
        <label>
          Heading scale
          <select value={values.headingScale} onChange={(event) => setValues((current) => ({ ...current, headingScale: event.target.value as TypographySettings["headingScale"] }))}>
            <option value="compact">Compact</option><option value="balanced">Balanced</option><option value="large">Large</option>
          </select>
        </label>
      </div>
      <div className="super-admin-theme-preview">
        <aside />
        <div>
          <h2 style={headingStyle}>Marketplace typography preview</h2>
          <p style={previewStyle}>Readable product names, descriptions and dashboard labels use this text configuration.</p>
        </div>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save typography settings"}</button>
      </div>
    </form>
  );
}
