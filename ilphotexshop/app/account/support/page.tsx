import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LifeBuoy } from "lucide-react";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { requireCustomerPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Support tickets | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function CustomerSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading support tickets…</div>}>
      <CustomerSupportContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomerSupportContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await connection();
  const [customer, params] = await Promise.all([
    requireCustomerPageUser("/account/support"),
    searchParams,
  ]);
  const status =
    params.status === "open" ||
    params.status === "in_progress" ||
    params.status === "resolved" ||
    params.status === "closed"
      ? params.status
      : "all";
  const tickets = await prisma.supportTicket.findMany({
    where: {
      requesterId: customer.id,
      ...(status === "all" ? {} : { status }),
    },
    select: {
      id: true,
      subject: true,
      category: true,
      priority: true,
      status: true,
      recipientRole: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
  });
  const counts = await prisma.supportTicket.groupBy({
    by: ["status"],
    where: { requesterId: customer.id },
    _count: { _all: true },
  });
  const count = (value: "open" | "in_progress" | "resolved" | "closed") =>
    counts.find((entry) => entry.status === value)?._count._all ?? 0;

  return (
    <CustomerPortalLayout active="support">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Help &amp; Support</span>
            <h1>My Support Tickets</h1>
            <p>Create requests, follow responses, and manage ticket status.</p>
          </div>
          <Link className="customer-orders-back" href="/account/support/new">Create ticket</Link>
        </div>

        <nav aria-label="Ticket status" className="customer-orders-filters">
          <Link aria-current={status === "all" ? "page" : undefined} className={status === "all" ? "is-active" : ""} href="/account/support">All tickets</Link>
          <Link aria-current={status === "open" ? "page" : undefined} className={status === "open" ? "is-active" : ""} href="/account/support?status=open">Open</Link>
          <Link aria-current={status === "in_progress" ? "page" : undefined} className={status === "in_progress" ? "is-active" : ""} href="/account/support?status=in_progress">In progress</Link>
          <Link aria-current={status === "resolved" ? "page" : undefined} className={status === "resolved" ? "is-active" : ""} href="/account/support?status=resolved">Resolved</Link>
          <Link aria-current={status === "closed" ? "page" : undefined} className={status === "closed" ? "is-active" : ""} href="/account/support?status=closed">Closed</Link>
        </nav>

        <section aria-label="Ticket summary" className="customer-payment-stats">
          <article className="customer-payment-stat-card is-blue"><span className="customer-payment-stat-icon is-blue"><LifeBuoy size={18} /></span><div className="customer-payment-stat-copy"><small>Open</small><strong>{count("open")}</strong><span>Awaiting support</span></div></article>
          <article className="customer-payment-stat-card is-yellow"><span className="customer-payment-stat-icon is-amber"><LifeBuoy size={18} /></span><div className="customer-payment-stat-copy"><small>In progress</small><strong>{count("in_progress")}</strong><span>Being reviewed</span></div></article>
          <article className="customer-payment-stat-card is-green"><span className="customer-payment-stat-icon is-green"><LifeBuoy size={18} /></span><div className="customer-payment-stat-copy"><small>Resolved / closed</small><strong>{count("resolved") + count("closed")}</strong><span>Completed tickets</span></div></article>
        </section>

        {tickets.length ? (
          <section className="customer-orders-table-wrap">
            <table className="customer-orders-table">
              <thead><tr><th>Ticket</th><th>Category</th><th>Recipient</th><th>Priority</th><th>Status</th><th>Messages</th><th>Updated</th><th>Action</th></tr></thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td><strong>{ticket.subject}</strong></td>
                    <td>{ticket.category}</td>
                    <td>{ticket.recipientRole === "admin" ? "Admin" : "Super Admin"}</td>
                    <td>{ticket.priority}</td>
                    <td><span className={`customer-security-status${ticket.status === "open" ? " is-active" : ""}`}>{ticket.status.replace("_", " ")}</span></td>
                    <td>{ticket._count.messages}</td>
                    <td>{dateFormat.format(ticket.updatedAt)}</td>
                    <td><Link className="customer-order-view" href={`/account/support/${encodeURIComponent(ticket.id)}`}>View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <section className="customer-orders-empty">
            <LifeBuoy aria-hidden="true" size={28} />
            <strong>No support tickets</strong>
            <span>Create a request if you need help with an order or account.</span>
            <Link className="customer-order-card-action" href="/account/support/new">Create ticket</Link>
          </section>
        )}
      </div>
    </CustomerPortalLayout>
  );
}
