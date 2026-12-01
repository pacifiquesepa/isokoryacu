import Image from "next/image";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import ConversationActions from "@/components/super-admin/conversation-actions";
import { getConversationDetails } from "@/lib/data-access/super-admin-communication";
import MerchantConversationThread from "@/components/merchant/conversation-thread";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [conversation, admin] = await Promise.all([
    getConversationDetails(id),
    requireSuperAdminPageUser("/super-admin/communication"),
  ]);
  if (!conversation) notFound();
  const recordFields = [
    { label: "Conversation ID", value: conversation.id },
    { label: "Subject", value: conversation.subject },
    { label: "Type", value: conversation.type },
    { label: "Status", value: conversation.status },
    {
      label: "Participants",
      value: `${conversation.participantIds.length} participants`,
    },
    {
      label: "Message history",
      value: "Up to 200 messages are included; attachment files are not embedded",
    },
    ...conversation.messages.map((message, index) => ({
      label: `Message ${index + 1} · ${message.senderName ?? "Unknown sender"} · ${dateFormat.format(message.createdAt)}`,
      value: [
        message.body,
        message.attachmentName
          ? `Attachment: ${message.attachmentName} (${message.attachmentType ?? "unknown type"})`
          : null,
      ]
        .filter((value): value is string => value !== null)
        .join("\n"),
    })),
  ];

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div><div className="super-admin-breadcrumb">Workspace / Communication Center / Conversation</div><h1>{conversation.subject}</h1><p>{conversation.type} conversation · {conversation.status}</p></div>
        <MessageSquare size={25} />
      </div>
      <section className="super-admin-panel super-admin-conversation-thread">
        <header className="super-admin-record-brand">
          <Image alt="" height={44} src="/ilphotox-shop-logo.png" width={44} />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Super Admin · Protected conversation record</span>
          </div>
        </header>
        <ConversationActions conversationId={conversation.id} status={conversation.status} />
        <MerchantConversationThread
          attachmentUrlPrefix={`/api/super-admin/communication/conversations/${encodeURIComponent(conversation.id)}/attachments`}
          initialMessages={conversation.messages}
          isOpen={conversation.status === "open"}
          messageUrl={`/api/super-admin/communication/conversations/${encodeURIComponent(conversation.id)}/messages`}
          merchantId={admin.id}
          typingUrl={`/api/super-admin/communication/conversations/${encodeURIComponent(conversation.id)}/typing`}
        />
        <SuperAdminRecordActions
          fields={recordFields}
          recordId={conversation.id}
          title={`Conversation — ${conversation.subject}`}
        />
      </section>
    </div>
  );
}
