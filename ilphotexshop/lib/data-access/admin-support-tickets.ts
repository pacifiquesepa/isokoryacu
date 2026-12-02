import "server-only";

import type { SupportTicketStatus } from "@prisma/client";
import { requireUserRole } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export async function getAdminSupportTickets() {
  await requireUserRole("admin");
  return prisma.supportTicket.findMany({
    where: { recipientRole: "admin" },
    include: {
      _count: { select: { messages: true } },
    },
    orderBy: [{ status: "asc" }, { priority: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function getAdminSupportTicket(ticketId: string) {
  await requireUserRole("admin");
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, recipientRole: "admin" },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 200,
      },
    },
  });
  if (!ticket) return null;
  const userIds = [
    ...new Set([
      ...(ticket.requesterId ? [ticket.requesterId] : []),
      ...ticket.messages.map((message) => message.senderId),
    ]),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  return {
    ...ticket,
    requester: ticket.requesterId ? userMap.get(ticket.requesterId) ?? null : null,
    messages: ticket.messages.map((message) => ({
      ...message,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

export async function addAdminSupportTicketMessage(
  ticketId: string,
  senderId: string,
  body: string,
) {
  await requireUserRole("admin");
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, recipientRole: "admin" },
    select: { id: true, status: true },
  });
  if (!ticket || ticket.status === "closed") return null;
  return prisma.$transaction(async (transaction) => {
    const message = await transaction.supportTicketMessage.create({
      data: { ticketId: ticket.id, senderId, body },
    });
    await transaction.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "in_progress" },
    });
    return message;
  });
}

export async function updateAdminSupportTicket(
  ticketId: string,
  status: SupportTicketStatus,
) {
  await requireUserRole("admin");
  const now = new Date();
  const result = await prisma.supportTicket.updateMany({
    where: { id: ticketId, recipientRole: "admin" },
    data: {
      status,
      resolvedAt: status === "resolved" || status === "closed" ? now : null,
      closedAt: status === "closed" ? now : null,
    },
  });
  return result.count === 1;
}
