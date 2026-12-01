"use client";

import { useMemo, useState, type FormEvent } from "react";

type Currency = "RWF" | "USD" | "EUR";
export type CurrencySettings = {
  currency: Currency;
  supportedCurrencies: Currency[];
  decimalPlaces: number;
  thousandsSeparator: "," | "." | " ";
  currencyPosition: "prefix" | "suffix";
};

export default function CurrencySettingsForm({
  settings,
}: {
  settings: CurrencySettings;
}) {
  const [values, setValues] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const preview = useMemo(() => {
    const amount = (1250000).toFixed(values.decimalPlaces);
    const [whole, decimals] = amount.split(".");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, values.thousandsSeparator);
    const formatted = decimals === undefined ? grouped : `${grouped}.${decimals}`;
    return values.currencyPosition === "prefix"
      ? `${values.currency} ${formatted}`
      : `${formatted} ${values.currency}`;
  }, [values]);

  function toggleCurrency(currency: Currency) {
    setValues((current) => {
      const exists = current.supportedCurrencies.includes(currency);
      const supportedCurrencies = exists
        ? current.supportedCurrencies.filter((item) => item !== currency)
        : [...current.supportedCurrencies, currency];
      return {
        ...current,
        supportedCurrencies,
        currency: supportedCurrencies.includes(current.currency)
          ? current.currency
          : supportedCurrencies[0] ?? "RWF",
      };
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/settings/currency", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | { settings?: CurrencySettings; error?: string }
        | null;
      if (!response.ok || !payload?.settings) {
        throw new Error(payload?.error || "Currency settings could not be saved.");
      }
      setValues(payload.settings);
      setNotice("Currency settings saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Currency settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="super-admin-profile-form" onSubmit={save}>
      <div className="super-admin-profile-form-grid">
        <label>
          Default currency
          <select value={values.currency} onChange={(event) => setValues((current) => ({ ...current, currency: event.target.value as Currency }))}>
            {values.supportedCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
          </select>
        </label>
        <label>
          Decimal places
          <input type="number" min={0} max={2} value={values.decimalPlaces} onChange={(event) => setValues((current) => ({ ...current, decimalPlaces: Number(event.target.value) }))} />
        </label>
        <label>
          Thousands separator
          <select value={values.thousandsSeparator} onChange={(event) => setValues((current) => ({ ...current, thousandsSeparator: event.target.value as CurrencySettings["thousandsSeparator"] }))}>
            <option value=",">Comma (,)</option>
            <option value=".">Dot (.)</option>
            <option value=" ">Space</option>
          </select>
        </label>
        <label>
          Currency position
          <select value={values.currencyPosition} onChange={(event) => setValues((current) => ({ ...current, currencyPosition: event.target.value as "prefix" | "suffix" }))}>
            <option value="suffix">After amount</option>
            <option value="prefix">Before amount</option>
          </select>
        </label>
        <fieldset>
          <legend>Supported currencies</legend>
          {(["RWF", "USD", "EUR"] as Currency[]).map((currency) => (
            <label key={currency}>
              <input checked={values.supportedCurrencies.includes(currency)} onChange={() => toggleCurrency(currency)} type="checkbox" />
              {currency}
            </label>
          ))}
        </fieldset>
      </div>
      <div className="super-admin-theme-preview"><aside /><div><strong>Currency preview</strong><span style={{ fontSize: "22px", fontWeight: 800 }}>{preview}</span></div></div>
      <div aria-live="polite" className="super-admin-profile-form-footer">
        {error && <p className="is-error">{error}</p>}
        {notice && <p className="is-success">{notice}</p>}
        <button disabled={busy || values.supportedCurrencies.length === 0} type="submit">{busy ? "Saving…" : "Save currency settings"}</button>
      </div>
    </form>
  );
}
