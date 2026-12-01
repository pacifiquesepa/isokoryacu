import Image from "next/image";
import { notFound } from "next/navigation";
import { LifeBuoy } from "lucide-react";
import SupportTicketDetailActions from "@/components/super-admin/support-ticket-detail-actions";
import { getSupportTicketDetails } from "@/lib/data-access/super-admin-communication";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SupportTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ticket = await getSupportTicketDetails(id);
  if (!ticket) notFound();
  const requesterName =
    ticket.requester?.name ?? ticket.guestName ?? "Guest requester";
  const requesterEmail =
    ticket.requester?.email ?? ticket.guestEmail ?? "Not provided";
  const requesterPhone =
    ticket.requester?.phone ?? ticket.guestPhone ?? "Not provided";
  const ticketFields = [
    { label: "Ticket ID", value: ticket.id },
    { label: "Subject", value: ticket.subject },
    { label: "Status", value: ticket.status },
    { label: "Priority", value: ticket.priority },
    { label: "Category", value: ticket.category },
    { label: "Requester", value: requesterName },
    { label: "Requester email", value: requesterEmail },
    { label: "Requester phone", value: requesterPhone },
    {
      label: "Assigned to",
      value: ticket.assignee
        ? `${ticket.assignee.name} · ${ticket.assignee.email}`
        : "Unassigned",
    },
    { label: "Description", value: ticket.description },
    { label: "Created", value: dateFormat.format(ticket.createdAt) },
    { label: "Reply history", value: "Up to 200 replies are included" },
    {
      label: "Resolved",
      value: ticket.resolvedAt
        ? dateFormat.format(ticket.resolvedAt)
        : "Not resolved",
    },
    {
      label: "Closed",
      value: ticket.closedAt ? dateFormat.format(ticket.closedAt) : "Not closed",
    },
  ];
  const recordFields = [
    ...ticketFields,
    ...ticket.messages.map((message, index) => ({
      label: `Reply ${index + 1} · ${message.sender?.name ?? "Unknown user"} · ${dateFormat.format(message.createdAt)}`,
      value: message.body,
    })),
  ];

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / Communication Center / Support Tickets / Ticket</div>
          <h1>{ticket.subject}</h1>
          <p>{ticket.status} · {ticket.priority} · {ticket.category}</p>
        </div>
        <LifeBuoy size={25} />
      </div>
      <section className="super-admin-panel super-admin-conversation-thread">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Protected support ticket</span>
          </div>
        </header>
        <SupportTicketDetailActions
          ticketId={ticket.id}
          status={ticket.status}
          assigneeEmail={ticket.assignee?.email ?? ""}
        />
        <dl className="super-admin-record-fields">
          {ticketFields.map((field) => (
            <div className="super-admin-record-field" key={field.label}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
        <div className="super-admin-conversation-messages">
          <article className="super-admin-conversation-message">
            <strong>{requesterName}</strong>
            <small>{dateFormat.format(ticket.createdAt)}</small>
            <p>{ticket.description}</p>
          </article>
          {ticket.messages.map((message) => (
            <article className="super-admin-conversation-message" key={message.id}>
              <strong>{message.sender?.name ?? "Unknown user"}</strong>
              <small>{dateFormat.format(message.createdAt)}</small>
              <p>{message.body}</p>
            </article>
          ))}
        </div>
        <SuperAdminRecordActions
          fields={recordFields}
          recordId={ticket.id}
          title={`Support ticket — ${ticket.subject}`}
        />
      </section>
    </div>
  );
}
