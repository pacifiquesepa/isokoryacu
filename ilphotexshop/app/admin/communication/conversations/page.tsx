import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { getAdminCommunicationData } from "@/lib/data-access/admin-communication";

export const metadata: Metadata = { title: "Admin Conversations" };

export default async function AdminConversationsPage() {
  const conversations = await getAdminCommunicationData();
  return (
    <main className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Admin / Communication</div>
          <h1>Conversations</h1>
          <p>Direct conversations that include your Admin account.</p>
        </div>
        <Link className="merchant-secondary-action" href="/admin/communication/support-tickets">
          Support tickets
        </Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        {conversations.length ? conversations.map((conversation) => (
          <article className="merchant-panel merchant-dashboard-section" key={conversation.id}>
            <h2>{conversation.subject}</h2>
            <p>{conversation.status} · {conversation._count.messages} messages</p>
            <p>{conversation.participants.map((participant) => participant.name).join(", ")}</p>
            <Link
              className="merchant-table-action"
              href={`/admin/communication/conversations/${encodeURIComponent(conversation.id)}`}
            >
              Open conversation
            </Link>
          </article>
        )) : (
          <div className="merchant-empty-state">
            <MessageCircle size={28} />
            <strong>No conversations yet</strong>
            <span>Merchant conversations with your Admin account will appear here.</span>
          </div>
        )}
      </section>
    </main>
  );
}
