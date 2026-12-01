"use client";

import { useState, type FormEvent } from "react";

export type MarketplaceSettings = {
  merchantRegistrationEnabled: boolean;
  customerRegistrationEnabled: boolean;
  productApprovalRequired: boolean;
  defaultProductVisibility: "pending" | "published" | "draft";
  productSchedulingEnabled: boolean;
  reviewsEnabled: boolean;
  cartEnabled: boolean;
};

export default function MarketplaceSettingsForm({
  settings,
}: {
  settings: MarketplaceSettings;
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
      const response = await fetch("/api/super-admin/settings/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: MarketplaceSettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Marketplace settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Marketplace settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Marketplace settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(field: keyof MarketplaceSettings) {
    setValues((current) => ({
      ...current,
      [field]: !Boolean(current[field]),
    }));
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label><input checked={values.merchantRegistrationEnabled} onChange={() => toggle("merchantRegistrationEnabled")} type="checkbox" /> Allow merchant registration</label>
        <label><input checked={values.customerRegistrationEnabled} onChange={() => toggle("customerRegistrationEnabled")} type="checkbox" /> Allow customer registration</label>
        <label><input checked={values.productApprovalRequired} onChange={() => toggle("productApprovalRequired")} type="checkbox" /> Require product approval</label>
        <label>
          Default product visibility
          <select value={values.defaultProductVisibility} onChange={(event) => setValues((current) => ({ ...current, defaultProductVisibility: event.target.value as MarketplaceSettings["defaultProductVisibility"] }))}>
            <option value="pending">Pending approval</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </label>
        <label><input checked={values.productSchedulingEnabled} onChange={() => toggle("productSchedulingEnabled")} type="checkbox" /> Allow scheduled publication</label>
        <label><input checked={values.reviewsEnabled} onChange={() => toggle("reviewsEnabled")} type="checkbox" /> Enable reviews and ratings</label>
        <label><input checked={values.cartEnabled} onChange={() => toggle("cartEnabled")} type="checkbox" /> Enable shopping cart</label>
      </div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy} type="submit">{busy ? "Saving…" : "Save marketplace settings"}</button>
      </div>
    </form>
  );
}
