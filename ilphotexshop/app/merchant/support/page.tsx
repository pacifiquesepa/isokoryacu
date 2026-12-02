import type { Metadata } from "next";
import { LifeBuoy } from "lucide-react";
import Link from "next/link";
import CreateMerchantSupportTicket from "@/components/merchant/create-support-ticket";
import { getMerchantSupportTickets } from "@/lib/data-access/merchant-portal";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";

export const metadata: Metadata = { title: "Support Tickets | Merchant portal" };

export default async function MerchantSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ recipient?: string | string[] }>;
}) {
  await requireMerchantWorkspacePermission("support.manage");
  const params = await searchParams;
  const requestedRecipient = Array.isArray(params.recipient)
    ? params.recipient[0]
    : params.recipient;
  const recipient =
    requestedRecipient === "admin" || requestedRecipient === "super_admin"
      ? requestedRecipient
      : undefined;
  const tickets = await getMerchantSupportTickets(recipient);
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading"><div><div className="merchant-breadcrumb">Workspace / Messages & Support</div><h1>{recipient === "admin" ? "Admin support" : recipient === "super_admin" ? "Super Admin support" : "Support Tickets"}</h1><p>Tickets created by this merchant and sent to the selected support team.</p></div></div>
      <nav aria-label="Support ticket recipient" className="merchant-filter-tabs">
        <Link className={!recipient ? "is-active" : ""} href="/merchant/support">All tickets</Link>
        <Link className={recipient === "admin" ? "is-active" : ""} href="/merchant/support?recipient=admin">Admin support</Link>
        <Link className={recipient === "super_admin" ? "is-active" : ""} href="/merchant/support?recipient=super_admin">Super Admin support</Link>
      </nav>
      <section aria-label="Support ticket summary" className="merchant-metrics">
        <article className="merchant-metric-card is-blue"><span className="merchant-metric-top">Visible tickets</span><strong>{tickets.length}</strong></article>
        <article className="merchant-metric-card is-yellow"><span className="merchant-metric-top">Open / in progress</span><strong>{tickets.filter((ticket) => ticket.status === "open" || ticket.status === "in_progress").length}</strong></article>
        <article className="merchant-metric-card is-green"><span className="merchant-metric-top">Resolved / closed</span><strong>{tickets.filter((ticket) => ticket.status === "resolved" || ticket.status === "closed").length}</strong></article>
      </section>
      <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Create support ticket</h2><p>Send a scoped request to ILPhotoX Shop support.</p></div></div>
        <CreateMerchantSupportTicket defaultRecipient={recipient ?? "super_admin"} />
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        {tickets.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Recipient</th>
                  <th>Status</th>
                  <th>Messages</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td><strong>{ticket.subject}</strong></td>
                    <td>{ticket.category}</td>
                    <td>{ticket.priority}</td>
                    <td>{ticket.recipientRole === "admin" ? "Admin" : "Super Admin"}</td>
                    <td>{ticket.status}</td>
                    <td>{ticket._count.messages}</td>
                    <td>
                      <Link
                        className="merchant-table-action"
                        href={`/merchant/support/${encodeURIComponent(ticket.id)}`}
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
          <div className="merchant-empty-state"><LifeBuoy size={28} /><strong>No support tickets</strong><span>Your support history will appear here.</span></div>
        )}
      </section>
    </div>
  );
}
