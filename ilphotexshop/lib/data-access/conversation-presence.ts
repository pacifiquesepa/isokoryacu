import "server-only";

import { prisma } from "@/lib/prisma";

export const conversationMessagePageSize = 50;

export async function touchConversationPresence(
  conversationId: string,
  memberId: string,
  userId: string,
) {
  const conversation = await prisma.communicationConversation.findFirst({
    where: {
      id: conversationId,
      participantIds: { has: memberId },
      status: "open",
    },
    select: { id: true },
  });
  if (!conversation) return false;

  await prisma.conversationPresence.upsert({
    where: {
      conversationId_userId: { conversationId, userId },
    },
    create: { conversationId, userId, lastSeenAt: new Date() },
    update: { lastSeenAt: new Date() },
  });
  return true;
}

export async function isAnotherConversationParticipantOnline(
  conversationId: string,
  excludedUserIds: string[],
) {
  const onlineSince = new Date(Date.now() - 60_000);
  return (await prisma.conversationPresence.count({
    where: {
      conversationId,
      userId: { notIn: excludedUserIds },
      lastSeenAt: { gte: onlineSince },
    },
  })) > 0;
}

export async function getEarlierConversationMessages(
  conversationId: string,
  participantId: string,
  beforeMessageId: string,
  pageSize = conversationMessagePageSize,
) {
  const conversation = await prisma.communicationConversation.findFirst({
    where: {
      id: conversationId,
      participantIds: { has: participantId },
    },
    select: { id: true },
  });
  if (!conversation) return null;

  const cursor = await prisma.communicationMessage.findFirst({
    where: { id: beforeMessageId, conversationId },
    select: { id: true, createdAt: true },
  });
  if (!cursor) return null;

  const rows = await prisma.communicationMessage.findMany({
    where: {
      conversationId,
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    },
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
    take: pageSize + 1,
  });
  const hasOlder = rows.length > pageSize;
  const messages = rows.slice(0, pageSize).reverse();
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
  };
}
