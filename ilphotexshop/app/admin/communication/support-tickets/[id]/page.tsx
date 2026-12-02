import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AdminSupportTicketActions from "@/components/admin/admin-support-ticket-actions";
import { getAdminSupportTicket } from "@/lib/data-access/admin-support-tickets";

export const metadata: Metadata = { title: "Admin Support Ticket" };
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function AdminSupportTicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ticket = await getAdminSupportTicket(id);
  if (!ticket) notFound();
  return (
    <main className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Admin / Communication / Ticket</div>
          <h1>{ticket.subject}</h1>
          <p>{ticket.category} · {ticket.priority} · {ticket.status}</p>
        </div>
        <Link className="merchant-secondary-action" href="/admin/communication/support-tickets">
          All Admin tickets
        </Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        <p>{ticket.description}</p>
        <p>
          Requester: {ticket.requester?.name ?? ticket.guestName ?? "Guest"}
          {ticket.requester?.email ? ` · ${ticket.requester.email}` : ticket.guestEmail ? ` · ${ticket.guestEmail}` : ""}
        </p>
        <div className="merchant-conversation-thread">
          {ticket.messages.map((message) => (
            <article className="merchant-conversation-message" key={message.id}>
              <header>
                <strong>{message.sender?.name ?? "Support"}</strong>
                <time>{dateFormat.format(message.createdAt)}</time>
              </header>
              <p>{message.body}</p>
            </article>
          ))}
        </div>
        <AdminSupportTicketActions status={ticket.status} ticketId={ticket.id} />
      </section>
    </main>
  );
}
