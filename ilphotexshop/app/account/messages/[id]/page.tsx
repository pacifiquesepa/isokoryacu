import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import PageLoading from "@/components/shared/page-loading";
import MerchantConversationThread from "@/components/merchant/conversation-thread";
import { getCustomerConversationDetail } from "@/lib/data-access/customer-messages";
import { requireCustomerPageUser } from "@/lib/authorization";

export const metadata: Metadata = { title: "Conversation | Customer workspace" };

export default function CustomerConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading message="Loading conversation…" />}>
      <CustomerConversationContent params={params} />
    </Suspense>
  );
}

async function CustomerConversationContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const customer = await requireCustomerPageUser("/account/messages");
  const conversation = await getCustomerConversationDetail(id);
  if (!conversation) notFound();
  return (
    <CustomerPortalLayout active="messages">
      <div className="customer-orders-page-heading">
        <div>
          <div className="customer-orders-breadcrumb">Customer workspace / Messages</div>
          <h1>{conversation.subject}</h1>
          <p>{conversation.status} · {conversation.type} conversation</p>
        </div>
        <Link className="customer-order-card-action" href="/account/messages">
          All messages
        </Link>
      </div>
      {(conversation.product || conversation.order) && (
        <section className="customer-orders-panel">
          {conversation.product && <p><strong>Product:</strong> {conversation.product.name}</p>}
          {conversation.order && <p><strong>Order:</strong> {conversation.order.id} · {conversation.order.status}</p>}
        </section>
      )}
      <section className="customer-orders-panel customer-conversation">
        <MerchantConversationThread
          attachmentUrlPrefix={`/api/customer/messages/${encodeURIComponent(conversation.id)}/attachments`}
          initialHasOlder={conversation.hasOlder}
          initialMessages={conversation.messages}
          initialOtherParticipantOnline={conversation.isOtherParticipantOnline}
          isOpen={conversation.status === "open"}
          merchantId={customer.id}
          messageUrl={`/api/customer/messages/${encodeURIComponent(conversation.id)}`}
          typingUrl={`/api/customer/messages/${encodeURIComponent(conversation.id)}/typing`}
        />
      </section>
    </CustomerPortalLayout>
  );
}
