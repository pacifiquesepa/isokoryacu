import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import CustomerSupportTicketReply from "@/components/customer/customer-support-ticket-reply";
import CustomerSupportTicketStatusAction from "@/components/customer/customer-support-ticket-status-action";
import { requireCustomerPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Support ticket | ILPhotoX Shop" };
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function CustomerSupportTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading ticket…</div>}>
      <CustomerSupportTicketDetailContent params={params} />
    </Suspense>
  );
}

async function CustomerSupportTicketDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [customer, { id }] = await Promise.all([
    requireCustomerPageUser("/account/support"),
    params,
  ]);
  const ticket = await prisma.supportTicket.findFirst({
    where: { id, requesterId: customer.id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!ticket) notFound();
  const senderIds = [...new Set(ticket.messages.map((message) => message.senderId))];
  const senders = await prisma.user.findMany({
    where: { id: { in: senderIds } },
    select: { id: true, name: true },
  });
  const senderMap = new Map(senders.map((sender) => [sender.id, sender.name]));
  const fields = [
    { label: "Ticket ID", value: ticket.id },
    { label: "Subject", value: ticket.subject },
    { label: "Category", value: ticket.category },
    { label: "Priority", value: ticket.priority },
    { label: "Status", value: ticket.status.replace("_", " ") },
    { label: "Recipient", value: ticket.recipientRole === "admin" ? "Admin" : "Super Admin" },
    { label: "Created", value: dateFormat.format(ticket.createdAt) },
    { label: "Description", value: ticket.description },
    ...ticket.messages.map((message, index) => ({
      label: `Message ${index + 1}`,
      value: `${senderMap.get(message.senderId) ?? "Support"} · ${dateFormat.format(message.createdAt)} · ${message.body}`,
    })),
  ];
  return (
    <CustomerPortalLayout active="support">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Help &amp; Support / Ticket</span>
            <h1>{ticket.subject}</h1>
            <p>{ticket.category} · {ticket.priority} · {ticket.status.replace("_", " ")}</p>
          </div>
          <Link className="customer-orders-back" href="/account/support">My tickets</Link>
        </div>
        <section className="customer-account-card">
          <h2>Ticket details</h2>
          <p>{ticket.description}</p>
          <div className="customer-support-status-actions">
            <CustomerSupportTicketStatusAction
              status={ticket.status}
              ticketId={ticket.id}
            />
          </div>
        </section>
        <section className="customer-account-card">
          <h2>Conversation</h2>
          <div className="customer-support-thread">
            {ticket.messages.map((message) => (
              <article key={message.id}>
                <strong>{senderMap.get(message.senderId) ?? "Support"}</strong>
                <time>{dateFormat.format(message.createdAt)}</time>
                <p>{message.body}</p>
              </article>
            ))}
          </div>
          {ticket.status !== "resolved" && ticket.status !== "closed" && (
            <CustomerSupportTicketReply ticketId={ticket.id} />
          )}
        </section>
        <section className="customer-account-card">
          <SuperAdminRecordActions
            fields={fields}
            recordId={ticket.id}
            title={`Support ticket - ${ticket.subject}`}
          />
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
