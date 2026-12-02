import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { getAdminSupportTickets } from "@/lib/data-access/admin-support-tickets";

export const metadata: Metadata = { title: "Admin Support Queue" };

export default async function AdminSupportTicketsPage() {
  const tickets = await getAdminSupportTickets();
  return (
    <main className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Admin / Communication</div>
          <h1>Support tickets</h1>
          <p>Tickets assigned to the Admin support queue.</p>
        </div>
        <Link className="merchant-secondary-action" href="/admin/communication/conversations">
          Conversations
        </Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        {tickets.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Requester</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Messages</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td><strong>{ticket.subject}</strong><small>{ticket.description}</small></td>
                    <td>{ticket.requesterId ?? ticket.guestName ?? "Guest"}</td>
                    <td>{ticket.category}</td>
                    <td>{ticket.priority}</td>
                    <td>{ticket.status}</td>
                    <td>{ticket._count.messages}</td>
                    <td>
                      <Link
                        className="merchant-table-action"
                        href={`/admin/communication/support-tickets/${encodeURIComponent(ticket.id)}`}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <LifeBuoy size={28} />
            <strong>No tickets in the Admin queue</strong>
            <span>Tickets sent to Admin will appear here.</span>
          </div>
        )}
      </section>
    </main>
  );
}
