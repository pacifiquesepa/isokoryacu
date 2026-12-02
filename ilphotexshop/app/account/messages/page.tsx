import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import PageLoading from "@/components/shared/page-loading";
import { getCustomerConversations } from "@/lib/data-access/customer-messages";
import { requireCustomerPageUser } from "@/lib/authorization";

export const metadata: Metadata = { title: "Messages | Customer workspace" };

export default function CustomerMessagesPage() {
  return (
    <Suspense fallback={<PageLoading message="Loading messages…" />}>
      <CustomerMessagesContent />
    </Suspense>
  );
}

async function CustomerMessagesContent() {
  await connection();
  await requireCustomerPageUser("/account/messages");
  const conversations = await getCustomerConversations();
  return (
    <CustomerPortalLayout active="messages">
      <div className="customer-orders-page-heading">
        <div>
          <div className="customer-orders-breadcrumb">Customer workspace / Messages</div>
          <h1>Messages</h1>
          <p>Conversations with merchants and shop support.</p>
        </div>
      </div>
      <section className="customer-orders-panel">
        {conversations.length ? conversations.map((conversation) => (
          <article className="customer-order-card" key={conversation.id}>
            <h2>{conversation.subject}</h2>
            <p>{conversation.status} · {conversation._count.messages} messages</p>
            <p>{conversation.participants.map((participant) => participant.name).join(", ")}</p>
            {(conversation.product || conversation.order) && (
              <p>{conversation.product?.name}{conversation.product && conversation.order ? " · " : ""}{conversation.order && `Order ${conversation.order.id} (${conversation.order.status})`}</p>
            )}
            <Link className="customer-order-card-action" href={`/account/messages/${encodeURIComponent(conversation.id)}`}>
              Open conversation
            </Link>
          </article>
        )) : (
          <div className="customer-orders-empty">
            <MessageCircle aria-hidden="true" size={28} />
            <strong>No conversations yet</strong>
            <span>Product questions and merchant replies will show here.</span>
          </div>
        )}
      </section>
    </CustomerPortalLayout>
  );
}
