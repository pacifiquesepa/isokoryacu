import "server-only";

import { requireUserRole } from "@/lib/authorization";
import {
  conversationMessagePageSize,
  getEarlierConversationMessages,
  isAnotherConversationParticipantOnline,
  touchConversationPresence,
} from "@/lib/data-access/conversation-presence";
import { prisma } from "@/lib/prisma";

export async function getAdminCommunicationData() {
  const admin = await requireUserRole("admin");
  const conversations = await prisma.communicationConversation.findMany({
    where: { participantIds: { has: admin.id } },
    include: {
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
      product: { select: { id: true, name: true } },
      order: { select: { id: true, status: true } },
      _count: { select: { messages: true } },
    },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  const participantIds = [
    ...new Set(conversations.flatMap((conversation) => conversation.participantIds)),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: participantIds } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  return conversations.map((conversation) => ({
    ...conversation,
    participants: conversation.participantIds
      .map((id) => userMap.get(id))
      .filter((user): user is (typeof users)[number] => Boolean(user)),
  }));
}

export async function getAdminConversationDetail(conversationId: string) {
  const admin = await requireUserRole("admin");
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId,
      senderId: { not: admin.id },
      readAt: null,
      conversation: { participantIds: { has: admin.id } },
    },
    data: { readAt: new Date() },
  });
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: admin.id } },
    select: {
      id: true,
      subject: true,
      type: true,
      status: true,
      participantIds: true,
      product: { select: { id: true, name: true } },
      order: { select: { id: true, status: true } },
      messages: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: conversationMessagePageSize + 1,
        select: {
          id: true,
          senderId: true,
          body: true,
          attachmentName: true,
          attachmentType: true,
          readAt: true,
          createdAt: true,
        },
      },
    },
  });
  if (!conversation) return null;
  const hasOlder = conversation.messages.length > conversationMessagePageSize;
  const visibleMessages = conversation.messages
    .slice(0, conversationMessagePageSize)
    .reverse();
  const users = await prisma.user.findMany({
    where: {
      id: {
        in: [
          ...new Set([
            ...conversation.participantIds,
            ...visibleMessages.map((message) => message.senderId),
          ]),
        ],
      },
    },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  return {
    ...conversation,
    hasOlder,
    isOtherParticipantOnline: await isAnotherConversationParticipantOnline(
      conversation.id,
      [admin.id],
    ),
    messages: visibleMessages.map((message) => ({
      ...message,
      senderName: userMap.get(message.senderId)?.name ?? null,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

export async function getAdminConversationUpdates(conversationId: string) {
  const admin = await requireUserRole("admin");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: admin.id } },
    select: { id: true, status: true },
  });
  if (!conversation) return null;
  await touchConversationPresence(conversation.id, admin.id, admin.id);
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId: conversation.id,
      senderId: { not: admin.id },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  const [messageRows, typing] = await prisma.$transaction([
    prisma.communicationMessage.findMany({
      where: { conversationId: conversation.id },
      select: {
        id: true,
        senderId: true,
        body: true,
        attachmentName: true,
        attachmentType: true,
        readAt: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: conversationMessagePageSize + 1,
    }),
    prisma.conversationTyping.count({
      where: {
        conversationId: conversation.id,
        userId: { not: admin.id },
        expiresAt: { gt: new Date() },
      },
    }),
  ]);
  const hasOlder = messageRows.length > conversationMessagePageSize;
  const messages = messageRows
    .slice(0, conversationMessagePageSize)
    .reverse();
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(messages.map((message) => message.senderId))] } },
    select: { id: true, name: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user.name]));
  return {
    messages: messages.map((message) => ({
      ...message,
      senderName: userMap.get(message.senderId) ?? null,
    })),
    hasOlder,
    isOtherParticipantTyping: typing > 0,
    isOtherParticipantOnline: await isAnotherConversationParticipantOnline(
      conversation.id,
      [admin.id],
    ),
    isOpen: conversation.status === "open",
  };
}

export async function getAdminConversationHistory(
  conversationId: string,
  beforeMessageId: string,
) {
  const admin = await requireUserRole("admin");
  return getEarlierConversationMessages(
    conversationId,
    admin.id,
    beforeMessageId,
  );
}

export async function addAdminConversationMessage(
  conversationId: string,
  input: {
    body: string;
    attachment?: { data: Uint8Array; name: string; type: string };
  },
) {
  const admin = await requireUserRole("admin");
  const conversation = await prisma.communicationConversation.findFirst({
    where: {
      id: conversationId,
      participantIds: { has: admin.id },
      status: "open",
    },
    select: { id: true },
  });
  if (!conversation) return null;
  return prisma.$transaction(async (transaction) => {
    await transaction.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: admin.id },
    });
    await transaction.communicationMessage.create({
      data: {
        conversationId: conversation.id,
        senderId: admin.id,
        body: input.body,
        attachmentData: input.attachment
          ? Uint8Array.from(input.attachment.data)
          : undefined,
        attachmentName: input.attachment?.name,
        attachmentType: input.attachment?.type,
      },
    });
    await transaction.communicationConversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });
  });
}

export async function setAdminConversationTyping(
  conversationId: string,
  isTyping: boolean,
) {
  const admin = await requireUserRole("admin");
  const conversation = await prisma.communicationConversation.findFirst({
    where: {
      id: conversationId,
      participantIds: { has: admin.id },
      status: "open",
    },
    select: { id: true },
  });
  if (!conversation) return false;
  if (!isTyping) {
    await prisma.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: admin.id },
    });
    return true;
  }
  await prisma.conversationTyping.upsert({
    where: {
      conversationId_userId: {
        conversationId: conversation.id,
        userId: admin.id,
      },
    },
    create: {
      conversationId: conversation.id,
      userId: admin.id,
      expiresAt: new Date(Date.now() + 5000),
    },
    update: { expiresAt: new Date(Date.now() + 5000) },
  });
  return true;
}

export async function getAdminConversationAttachment(
  conversationId: string,
  messageId: string,
) {
  const admin = await requireUserRole("admin");
  const message = await prisma.communicationMessage.findFirst({
    where: {
      id: messageId,
      conversationId,
      conversation: { participantIds: { has: admin.id } },
    },
    select: {
      attachmentData: true,
      attachmentName: true,
      attachmentType: true,
    },
  });
  return message?.attachmentData && message.attachmentName && message.attachmentType
    ? message
    : null;
}
