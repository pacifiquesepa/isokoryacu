import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MerchantConversationThread from "@/components/merchant/conversation-thread";
import { getAdminConversationDetail } from "@/lib/data-access/admin-communication";
import { requireUserRole } from "@/lib/authorization";

export const metadata: Metadata = { title: "Admin Conversation" };

export default async function AdminConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [admin, conversation] = await Promise.all([
    requireUserRole("admin"),
    getAdminConversationDetail(id),
  ]);
  if (!conversation) notFound();
  return (
    <main className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Admin / Communication / Conversation</div>
          <h1>{conversation.subject}</h1>
          <p>{conversation.status} · {conversation.type} conversation</p>
        </div>
        <Link className="merchant-secondary-action" href="/admin/communication/conversations">
          All conversations
        </Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        {(conversation.product || conversation.order) && (
          <div className="merchant-conversation-references">
            {conversation.product && <p><strong>Product:</strong> {conversation.product.name}</p>}
            {conversation.order && <p><strong>Order:</strong> {conversation.order.id} · {conversation.order.status}</p>}
          </div>
        )}
        <MerchantConversationThread
          attachmentUrlPrefix={`/api/admin/communication/conversations/${encodeURIComponent(conversation.id)}/attachments`}
          initialHasOlder={conversation.hasOlder}
          initialMessages={conversation.messages}
          initialOtherParticipantOnline={conversation.isOtherParticipantOnline}
          isOpen={conversation.status === "open"}
          merchantId={admin.id}
          messageUrl={`/api/admin/communication/conversations/${encodeURIComponent(conversation.id)}/messages`}
          typingUrl={`/api/admin/communication/conversations/${encodeURIComponent(conversation.id)}/typing`}
        />
      </section>
    </main>
  );
}
