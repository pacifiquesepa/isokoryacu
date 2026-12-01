import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMerchantConversationDetail } from "@/lib/data-access/merchant-portal";
import MerchantConversationThread from "@/components/merchant/conversation-thread";
import {
  getMerchantWorkspacePermissions,
  getAuthenticatedUser,
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";

export const metadata: Metadata = { title: "Conversation | Merchant portal" };
export default async function MerchantConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireMerchantWorkspacePermission("messages.view");
  const [conversation, merchant] = await Promise.all([
    getMerchantConversationDetail(id),
    requireMerchantPageUser("/merchant/messages"),
  ]);
  const authenticatedUser = await getAuthenticatedUser();
  const permissions = authenticatedUser
    ? await getMerchantWorkspacePermissions(authenticatedUser.id)
    : null;
  if (!conversation) notFound();
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div><div className="merchant-breadcrumb">Workspace / Messages / Conversation</div><h1>{conversation.subject}</h1><p>{conversation.status} · {conversation.type} conversation</p></div>
        <Link className="merchant-secondary-action" href="/merchant/messages">All conversations</Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        <MerchantConversationThread
          attachmentUrlPrefix={`/api/seller/messages/${encodeURIComponent(conversation.id)}/attachments`}
          canReply={!permissions || permissions.isOwner || permissions.permissions.includes("messages.manage")}
          initialMessages={conversation.messages}
          isOpen={conversation.status === "open"}
          messageUrl={`/api/seller/messages/${encodeURIComponent(conversation.id)}`}
          merchantId={merchant.id}
          typingUrl={`/api/seller/messages/${encodeURIComponent(conversation.id)}/typing`}
        />
      </section>
    </div>
  );
}
