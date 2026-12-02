"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

export default function CreateMerchantAdminConversation({
  admins,
}: {
  admins: { id: string; name: string; email: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useToastStatus(error);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/seller/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: String(formData.get("adminId") ?? ""),
          subject: String(formData.get("subject") ?? ""),
          body: String(formData.get("body") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null) as
        | { id?: string; error?: string }
        | null;
      if (!response.ok || !result?.id) {
        throw new Error(result?.error ?? "Conversation could not be created.");
      }
      router.push(`/merchant/messages/${encodeURIComponent(result.id)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Conversation could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label>
        Admin
        <select name="adminId" required defaultValue="">
          <option value="" disabled>Select an Admin</option>
          {admins.map((admin) => (
            <option key={admin.id} value={admin.id}>{admin.name} · {admin.email}</option>
          ))}
        </select>
      </label>
      <label>
        Subject
        <input maxLength={200} minLength={3} name="subject" required />
      </label>
      <label>
        Message
        <textarea maxLength={4000} minLength={1} name="body" required rows={3} />
      </label>
      <button className="merchant-primary-action" disabled={busy || admins.length === 0} type="submit">
        {busy ? "Starting…" : "Start conversation"}
      </button>
      {admins.length === 0 && <p>No Admin contacts are currently available.</p>}
    </form>
  );
}
