import "server-only";

import { requireUserRole } from "@/lib/authorization";
import {
  conversationMessagePageSize,
  getEarlierConversationMessages,
  isAnotherConversationParticipantOnline,
  touchConversationPresence,
} from "@/lib/data-access/conversation-presence";
import { prisma } from "@/lib/prisma";

export async function getCustomerConversations() {
  const customer = await requireUserRole("customer");
  const conversations = await prisma.communicationConversation.findMany({
    where: { participantIds: { has: customer.id } },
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
  const participants = await prisma.user.findMany({
    where: { id: { in: participantIds } },
    select: { id: true, name: true, email: true, role: true },
  });
  const participantMap = new Map(participants.map((participant) => [participant.id, participant]));
  return conversations.map((conversation) => ({
    ...conversation,
    participants: conversation.participantIds
      .map((id) => participantMap.get(id))
      .filter((participant): participant is (typeof participants)[number] => Boolean(participant)),
  }));
}

export async function getCustomerConversationDetail(conversationId: string) {
  const customer = await requireUserRole("customer");
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId,
      senderId: { not: customer.id },
      readAt: null,
      conversation: { participantIds: { has: customer.id } },
    },
    data: { readAt: new Date() },
  });
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: customer.id } },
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
  const senderIds = [...new Set(visibleMessages.map((message) => message.senderId))];
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set([...conversation.participantIds, ...senderIds])] } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  return {
    ...conversation,
    hasOlder,
    isOtherParticipantOnline: await isAnotherConversationParticipantOnline(
      conversation.id,
      [customer.id],
    ),
    messages: visibleMessages.map((message) => ({
      ...message,
      senderName: userMap.get(message.senderId)?.name ?? null,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

export async function getCustomerConversationUpdates(conversationId: string) {
  const customer = await requireUserRole("customer");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: customer.id } },
    select: { id: true, status: true },
  });
  if (!conversation) return null;
  await touchConversationPresence(conversation.id, customer.id, customer.id);
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId: conversation.id,
      senderId: { not: customer.id },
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
        userId: { not: customer.id },
        expiresAt: { gt: new Date() },
      },
    }),
  ]);
  const hasOlder = messageRows.length > conversationMessagePageSize;
  const messages = messageRows
    .slice(0, conversationMessagePageSize)
    .reverse();
  const senders = await prisma.user.findMany({
    where: { id: { in: [...new Set(messages.map((message) => message.senderId))] } },
    select: { id: true, name: true },
  });
  const senderNames = new Map(senders.map((sender) => [sender.id, sender.name]));
  return {
    messages: messages.map((message) => ({
      ...message,
      senderName: senderNames.get(message.senderId) ?? null,
    })),
    hasOlder,
    isOtherParticipantTyping: typing > 0,
    isOtherParticipantOnline: await isAnotherConversationParticipantOnline(
      conversation.id,
      [customer.id],
    ),
    isOpen: conversation.status === "open",
  };
}

export async function getCustomerConversationHistory(
  conversationId: string,
  beforeMessageId: string,
) {
  const customer = await requireUserRole("customer");
  return getEarlierConversationMessages(
    conversationId,
    customer.id,
    beforeMessageId,
  );
}

export async function addCustomerConversationMessage(
  conversationId: string,
  input: {
    body: string;
    attachment?: { data: Uint8Array; name: string; type: string };
  },
) {
  const customer = await requireUserRole("customer");
  const conversation = await prisma.communicationConversation.findFirst({
    where: {
      id: conversationId,
      participantIds: { has: customer.id },
      status: "open",
    },
    select: { id: true },
  });
  if (!conversation) return null;
  const now = new Date();
  return prisma.$transaction(async (transaction) => {
    await transaction.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: customer.id },
    });
    await transaction.communicationMessage.create({
      data: {
        conversationId: conversation.id,
        senderId: customer.id,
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
      data: { lastMessageAt: now },
    });
    return true;
  });
}

export async function setCustomerConversationTyping(
  conversationId: string,
  isTyping: boolean,
) {
  const customer = await requireUserRole("customer");
  const conversation = await prisma.communicationConversation.findFirst({
    where: {
      id: conversationId,
      participantIds: { has: customer.id },
      status: "open",
    },
    select: { id: true },
  });
  if (!conversation) return false;
  if (!isTyping) {
    await prisma.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: customer.id },
    });
    return true;
  }
  await prisma.conversationTyping.upsert({
    where: {
      conversationId_userId: {
        conversationId: conversation.id,
        userId: customer.id,
      },
    },
    create: {
      conversationId: conversation.id,
      userId: customer.id,
      expiresAt: new Date(Date.now() + 5000),
    },
    update: { expiresAt: new Date(Date.now() + 5000) },
  });
  return true;
}

export async function getCustomerConversationAttachment(
  conversationId: string,
  messageId: string,
) {
  const customer = await requireUserRole("customer");
  const message = await prisma.communicationMessage.findFirst({
    where: {
      id: messageId,
      conversationId,
      conversation: { participantIds: { has: customer.id } },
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
