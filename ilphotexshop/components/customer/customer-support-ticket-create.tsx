"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function CustomerSupportTicketCreate() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim() || undefined,
          phone: String(formData.get("phone") ?? "").trim() || undefined,
          category: String(formData.get("category") ?? "General"),
          subject: String(formData.get("subject") ?? "").trim(),
          message: String(formData.get("message") ?? "").trim(),
        }),
      });
      const result = await response.json().catch(() => null) as { ticketId?: string; error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Support ticket could not be created.");
      setNotice(`Ticket created: #${result?.ticketId?.slice(-8).toUpperCase()}`);
      form.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Support ticket could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="customer-address-form" onSubmit={submit}>
      <div className="customer-account-form-grid">
        <label>Full name<input maxLength={100} minLength={2} name="name" required /></label>
        <label>Email<input maxLength={254} name="email" type="email" /></label>
        <label>Phone<input maxLength={32} name="phone" type="tel" /></label>
        <label>Category
          <select defaultValue="General" name="category">
            <option>General</option><option>Order</option><option>Payment</option><option>Product</option><option>Merchant</option><option>Account</option>
          </select>
        </label>
        <label>
          Subject
          <input maxLength={200} minLength={3} name="subject" required />
        </label>
        <label>
          Message
          <textarea maxLength={4000} minLength={3} name="message" required rows={5} />
        </label>
      </div>
      <div className="customer-account-form-footer">
        <button disabled={busy} type="submit">{busy ? "Submitting…" : "Create ticket"}</button>
      </div>
    </form>
  );
}
