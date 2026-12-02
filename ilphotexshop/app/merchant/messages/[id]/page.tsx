import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMerchantConversationDetail } from "@/lib/data-access/merchant-portal";
import MerchantConversationThread from "@/components/merchant/conversation-thread";
import MerchantLoadingState from "@/components/merchant/loading-state";
import {
  getMerchantWorkspacePermissions,
  requireAuthenticatedUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";

export const metadata: Metadata = { title: "Conversation | Merchant portal" };

export default function MerchantConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantConversationDetailContent params={params} />
    </Suspense>
  );
}

async function MerchantConversationDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireMerchantWorkspacePermission("messages.view");
  const [conversation, merchant] = await Promise.all([
    getMerchantConversationDetail(id),
    requireAuthenticatedUser(),
  ]);
  const permissions = await getMerchantWorkspacePermissions(merchant.id);
  if (!conversation) notFound();
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div><div className="merchant-breadcrumb">Workspace / Messages / Conversation</div><h1>{conversation.subject}</h1><p>{conversation.status} · {conversation.type} conversation</p></div>
        <Link className="merchant-secondary-action" href="/merchant/messages">All conversations</Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        {(conversation.product || conversation.order) && (
          <div className="merchant-conversation-references">
            {conversation.product && (
              <p><strong>Product:</strong> {conversation.product.name}</p>
            )}
            {conversation.order && (
              <p><strong>Order:</strong> {conversation.order.id} · {conversation.order.status}</p>
            )}
          </div>
        )}
        <MerchantConversationThread
          attachmentUrlPrefix={`/api/seller/messages/${encodeURIComponent(conversation.id)}/attachments`}
          canReply={!permissions || permissions.isOwner || permissions.permissions.includes("messages.manage")}
          initialHasOlder={conversation.hasOlder}
          initialMessages={conversation.messages}
          initialOtherParticipantOnline={conversation.isOtherParticipantOnline}
          isOpen={conversation.status === "open"}
          messageUrl={`/api/seller/messages/${encodeURIComponent(conversation.id)}`}
          merchantId={merchant.id}
          typingUrl={`/api/seller/messages/${encodeURIComponent(conversation.id)}/typing`}
        />
      </section>
    </div>
  );
}
