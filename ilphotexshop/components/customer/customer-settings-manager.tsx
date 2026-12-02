"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

type Settings = {
  language: "en" | "fr" | "rw";
  appearance: "light" | "dark" | "system";
  notificationEmail: boolean;
  notificationInApp: boolean;
  securityAlertsEmail: boolean;
  deleteRequests: {
    id: string;
    reason: string;
    status: "pending" | "approved" | "rejected";
    reviewedAt: Date | null;
    reviewNote: string | null;
    createdAt: Date;
  }[];
};

export default function CustomerSettingsManager({
  settings,
}: {
  settings: Settings;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    const body = {
      language: String(formData.get("language")),
      appearance: String(formData.get("appearance")),
      notificationEmail: formData.get("notificationEmail") === "on",
      notificationInApp: formData.get("notificationInApp") === "on",
      securityAlertsEmail: formData.get("securityAlertsEmail") === "on",
    };
    try {
      const response = await fetch("/api/account/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Settings could not be saved.");
      window.localStorage.setItem("ilphotox-language", body.language);
      document.documentElement.dataset.theme =
        body.appearance === "system"
          ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
          : body.appearance;
      setNotice("Preferences saved.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function requestDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm("Submit a request to delete this account?")) return;
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: String(formData.get("reason") ?? "").trim(),
          password: String(formData.get("password") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Delete request could not be submitted.");
      setNotice("Delete-account request submitted for review.");
      event.currentTarget.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Delete request could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-settings-manager">
      <section className="customer-account-card">
        <div className="customer-account-card-heading">
          <h2>Language & appearance</h2>
          <p>Choose the language and color mode for your customer workspace.</p>
        </div>
        <form className="customer-address-form" onSubmit={savePreferences}>
          <div className="customer-account-form-grid">
            <label>
              Language
              <select defaultValue={settings.language} name="language">
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="rw">Ikinyarwanda</option>
              </select>
            </label>
            <label>
              Appearance
              <select defaultValue={settings.appearance} name="appearance">
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </label>
          </div>

          <div className="customer-settings-notifications">
            <label>
              <input defaultChecked={settings.notificationEmail} name="notificationEmail" type="checkbox" />
              Email notifications
            </label>
            <label>
              <input defaultChecked={settings.notificationInApp} name="notificationInApp" type="checkbox" />
              In-app notifications
            </label>
            <label>
              <input defaultChecked={settings.securityAlertsEmail} name="securityAlertsEmail" type="checkbox" />
              Security alerts by email
            </label>
          </div>
          <div className="customer-account-form-footer">
            <button disabled={busy} type="submit">{busy ? "Saving…" : "Save preferences"}</button>
          </div>
        </form>
      </section>

      <section className="customer-account-card">
        <div className="customer-account-card-heading">
          <h2>Delete account request</h2>
          <p>Submit a reviewed request. Your account is not deleted immediately.</p>
        </div>
        {settings.deleteRequests.some((request) => request.status === "pending") ? (
          <p className="customer-settings-request-status" role="status">
            A delete-account request is awaiting review.
          </p>
        ) : (
          <form className="customer-address-form" onSubmit={requestDelete}>
            <label>
              Reason
              <textarea maxLength={1000} minLength={10} name="reason" required rows={4} />
            </label>
            <label>
              Confirm password
              <input autoComplete="current-password" maxLength={72} name="password" required type="password" />
            </label>
            <div className="customer-account-form-footer">
              <button className="is-danger" disabled={busy} type="submit">
                {busy ? "Submitting…" : "Request account deletion"}
              </button>
            </div>
          </form>
        )}
        {settings.deleteRequests.length > 0 && (
          <div className="customer-settings-request-history">
            <h3>Request history</h3>
            {settings.deleteRequests.map((request) => (
              <div key={request.id}>
                <strong>{request.status}</strong>
                <span>{new Date(request.createdAt).toLocaleString("en-RW")}</span>
                {request.reviewNote && <p>{request.reviewNote}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
