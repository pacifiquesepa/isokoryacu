import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMerchantSupportTicketDetail } from "@/lib/data-access/merchant-portal";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import MerchantSupportTicketReply from "@/components/merchant/support-ticket-reply";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";

export const metadata: Metadata = { title: "Support Ticket | Merchant portal" };
const dateFormat = new Intl.DateTimeFormat("en-RW", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default async function MerchantSupportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireMerchantWorkspacePermission("support.manage");
  const ticket = await getMerchantSupportTicketDetail(id);
  if (!ticket) notFound();
  const recordFields = [
    { label: "Ticket ID", value: ticket.id },
    { label: "Subject", value: ticket.subject },
    { label: "Category", value: ticket.category },
    { label: "Priority", value: ticket.priority },
    { label: "Status", value: ticket.status },
    { label: "Recipient", value: ticket.recipientRole === "admin" ? "Admin" : "Super Admin" },
    { label: "Created", value: dateFormat.format(ticket.createdAt) },
    { label: "Description", value: ticket.description },
    ...ticket.messages.map((message, index) => ({
      label: `Message ${index + 1}`,
      value: `${message.sender?.name ?? "Support"} · ${dateFormat.format(message.createdAt)} · ${message.body}`,
    })),
  ];
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div><div className="merchant-breadcrumb">Workspace / Support / Ticket</div><h1>{ticket.subject}</h1><p>{ticket.category} · {ticket.priority} · {ticket.status} · {ticket.recipientRole === "admin" ? "Admin queue" : "Super Admin queue"}</p></div>
        <Link className="merchant-secondary-action" href="/merchant/support">All tickets</Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        <p>{ticket.description}</p>
        <div className="merchant-conversation-thread">
          {ticket.messages.map((message) => (
            <article className="merchant-conversation-message" key={message.id}>
              <strong>{message.sender?.name ?? "Support"}</strong>
              <time>{dateFormat.format(message.createdAt)}</time>
              <p>{message.body}</p>
            </article>
          ))}
        </div>
        {ticket.canReply && ticket.status !== "resolved" && ticket.status !== "closed" && (
          <MerchantSupportTicketReply ticketId={ticket.id} />
        )}
      </section>
      <section className="merchant-panel merchant-record-detail">
        <div className="merchant-record-export">
          <h2>Ticket record</h2>
          <p>Download or share an official copy of this support ticket.</p>
          <SuperAdminRecordActions
            fields={recordFields}
            recordId={ticket.id}
            title={`Support ticket - ${ticket.subject}`}
          />
        </div>
      </section>
    </div>
  );
}
