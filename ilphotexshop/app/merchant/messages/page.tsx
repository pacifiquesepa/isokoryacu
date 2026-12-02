import { Suspense } from "react";
import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { getMerchantCommunicationData } from "@/lib/data-access/merchant-portal";
import { getMerchantAdminContacts } from "@/lib/data-access/merchant-portal";
import CreateMerchantAdminConversation from "@/components/merchant/create-admin-conversation";
import MerchantLoadingState from "@/components/merchant/loading-state";
import {
  getMerchantWorkspacePermissions,
  requireAuthenticatedUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";

export const metadata: Metadata = { title: "Messages | Merchant portal" };

export default function MerchantMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantMessagesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantMessagesContent({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  await requireMerchantWorkspacePermission("messages.view");
  const params = await searchParams;
  const requestedType = Array.isArray(params.type) ? params.type[0] : params.type;
  const filter =
    requestedType === "customer" || requestedType === "admin"
      ? requestedType
      : "all";
  const user = await requireAuthenticatedUser();
  const permissions = await getMerchantWorkspacePermissions(user.id);
  const canStartConversation = Boolean(
    permissions?.isOwner || permissions?.permissions.includes("messages.manage"),
  );
  const [{ conversations }, admins] = await Promise.all([
    getMerchantCommunicationData(filter),
    canStartConversation ? getMerchantAdminContacts() : Promise.resolve([]),
  ]);
  const pageTitle =
    filter === "customer"
      ? "Customer chats"
      : filter === "admin"
        ? "Admin conversations"
        : "All messages";
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading"><div><div className="merchant-breadcrumb">Workspace / Messages & Support</div><h1>{pageTitle}</h1><p>Only conversations that include your merchant account.</p></div></div>
      {canStartConversation && <section className="merchant-panel merchant-form-panel">
        <div className="merchant-panel-heading"><div><h2>Start an Admin conversation</h2><p>Choose an Admin for a direct shop conversation.</p></div></div>
        <CreateMerchantAdminConversation admins={admins} />
      </section>}
      <section className="merchant-panel merchant-dashboard-section">
        {conversations.length ? conversations.map((conversation) => (
          <article className="merchant-panel merchant-dashboard-section" key={conversation.id}>
            <h2>{conversation.subject}</h2>
            <p>{conversation.status} · {conversation._count.messages} messages</p>
            <p>{conversation.participants.map((participant) => participant?.name ?? "Unknown").join(", ")}</p>
            {(conversation.product || conversation.order) && (
              <p>{conversation.product?.name}{conversation.product && conversation.order ? " · " : ""}{conversation.order && `Order ${conversation.order.id} (${conversation.order.status})`}</p>
            )}
            <Link className="merchant-table-action" href={`/merchant/messages/${encodeURIComponent(conversation.id)}`}>View conversation</Link>
          </article>
        )) : (
          <div className="merchant-empty-state"><MessageCircle size={28} /><strong>No conversations yet</strong><span>Merchant conversations from customers or admins will appear here.</span></div>
        )}
      </section>
    </div>
  );
}
