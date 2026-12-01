import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireMerchantPageUser } from "@/lib/authorization";

export async function getMerchantCustomers() {
  const merchant = await requireMerchantPageUser("/merchant/customers");
  const rows = await prisma.order.findMany({
    where: { items: { some: { sellerId: merchant.id } } },
    select: {
      id: true,
      customerId: true,
      createdAt: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
      items: {
        where: { sellerId: merchant.id },
        select: { quantity: true, merchantLineTotal: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const customers = new Map<string, {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    orders: number;
    units: number;
    purchases: number;
    lastPurchase: Date;
  }>();
  for (const order of rows) {
    const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const purchases = order.items.reduce((sum, item) => sum + item.merchantLineTotal, 0);
    const current = customers.get(order.customerId);
    if (current) {
      current.orders += 1;
      current.units += units;
      current.purchases += purchases;
      if (order.createdAt > current.lastPurchase) current.lastPurchase = order.createdAt;
    } else {
      customers.set(order.customerId, {
        id: order.customer.id,
        name: order.customer.name,
        email: order.customer.email,
        phone: order.customer.phone,
        orders: 1,
        units,
        purchases,
        lastPurchase: order.createdAt,
      });
    }
  }
  return [...customers.values()].sort(
    (a, b) => b.lastPurchase.getTime() - a.lastPurchase.getTime(),
  );
}

export async function getMerchantPromotionData() {
  const merchant = await requireMerchantPageUser("/merchant/promotions");
  const [
    featured,
    activeBanners,
    globalCoupons,
    globalCampaigns,
    coupons,
    campaigns,
    banners,
    redemptions,
    campaignEvents,
  ] = await prisma.$transaction([
    prisma.featuredMerchant.findMany({
      where: { merchantId: merchant.id },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.homepageBanner.count({
      where: {
        merchantId: null,
        status: "active",
        startsAt: { lte: new Date() },
        endsAt: { gte: new Date() },
      },
    }),
    prisma.coupon.count({
      where: {
        merchantId: null,
        status: { in: ["active", "scheduled"] },
        startsAt: { lte: new Date() },
        endsAt: { gte: new Date() },
      },
    }),
    prisma.marketingCampaign.count({
      where: { merchantId: null, status: { in: ["active", "scheduled"] } },
    }),
    prisma.coupon.findMany({
      where: { merchantId: merchant.id },
      include: { _count: { select: { redemptions: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    prisma.marketingCampaign.findMany({
      where: { merchantId: merchant.id },
      include: { _count: { select: { events: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    prisma.homepageBanner.findMany({
      where: { merchantId: merchant.id },
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.couponRedemption.count({
      where: { coupon: { merchantId: merchant.id } },
    }),
    prisma.marketingCampaignEvent.count({
      where: { campaign: { merchantId: merchant.id } },
    }),
  ]);
  return {
    merchant,
    featured,
    activeBanners,
    coupons: globalCoupons,
    campaigns: globalCampaigns,
    merchantCoupons: coupons,
    merchantCampaigns: campaigns,
    merchantBanners: banners,
    couponRedemptions: redemptions,
    campaignEvents,
  };
}

export async function getMerchantCommunicationData() {
  const merchant = await requireMerchantPageUser("/merchant/messages");
  const conversations = await prisma.communicationConversation.findMany({
    where: { participantIds: { has: merchant.id } },
    include: {
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { messages: true } },
    },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  const participantIds = [
    ...new Set(conversations.flatMap((row) => row.participantIds)),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: participantIds } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  return {
    conversations: conversations.map((conversation) => ({
      ...conversation,
      participants: conversation.participantIds
        .map((id) => userMap.get(id))
        .filter((user): user is (typeof users)[number] => Boolean(user)),
    })),
  };
}

export async function getMerchantSupportTickets() {
  const merchant = await requireMerchantPageUser("/merchant/support");
  return prisma.supportTicket.findMany({
    where: {
      OR: [
        { requesterId: merchant.id },
        { assignedToId: merchant.id },
        { subject: { contains: merchant.name, mode: Prisma.QueryMode.insensitive } },
      ],
    },
    include: { _count: { select: { messages: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function getMerchantConversationDetail(conversationId: string) {
  const merchant = await requireMerchantPageUser("/merchant/messages");
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId,
      senderId: { not: merchant.id },
      readAt: null,
      conversation: { participantIds: { has: merchant.id } },
    },
    data: { readAt: new Date() },
  });
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id } },
    select: {
      id: true,
      subject: true,
      type: true,
      status: true,
      participantIds: true,
      messages: {
        orderBy: { createdAt: "asc" },
        take: 200,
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
  const senderIds = [...new Set(conversation.messages.map((message) => message.senderId))];
  const participants = await prisma.user.findMany({
    where: { id: { in: [...new Set([...conversation.participantIds, ...senderIds])] } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(participants.map((participant) => [participant.id, participant]));
  return {
    ...conversation,
    messages: conversation.messages.map((message) => ({
      ...message,
      senderName: userMap.get(message.senderId)?.name ?? null,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

export async function getMerchantConversationUpdates(conversationId: string) {
  const merchant = await requireMerchantPageUser("/merchant/messages");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id } },
    select: { id: true, status: true },
  });
  if (!conversation) return null;
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId: conversation.id,
      senderId: { not: merchant.id },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  const [messages, typing] = await prisma.$transaction([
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
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: 200,
    }),
    prisma.conversationTyping.count({
      where: {
        conversationId: conversation.id,
        userId: { not: merchant.id },
        expiresAt: { gt: new Date() },
      },
    }),
  ]);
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
    isOtherParticipantTyping: typing > 0,
    isOpen: conversation.status === "open",
  };
}

export async function addMerchantConversationMessage(
  conversationId: string,
  input: {
    body: string;
    attachment?: { data: Uint8Array; name: string; type: string };
  },
) {
  const merchant = await requireMerchantPageUser("/merchant/messages");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id }, status: "open" },
    select: { id: true },
  });
  if (!conversation) return null;
  const now = new Date();
  return prisma.$transaction(async (transaction) => {
    await transaction.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: merchant.id },
    });
    await transaction.communicationMessage.create({
      data: {
        conversationId: conversation.id,
        senderId: merchant.id,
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
  });
}

export async function setMerchantConversationTyping(
  conversationId: string,
  isTyping: boolean,
) {
  const merchant = await requireMerchantPageUser("/merchant/messages");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id }, status: "open" },
    select: { id: true },
  });
  if (!conversation) return false;
  if (!isTyping) {
    await prisma.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: merchant.id },
    });
    return true;
  }
  await prisma.conversationTyping.upsert({
    where: {
      conversationId_userId: {
        conversationId: conversation.id,
        userId: merchant.id,
      },
    },
    create: {
      conversationId: conversation.id,
      userId: merchant.id,
      expiresAt: new Date(Date.now() + 5000),
    },
    update: { expiresAt: new Date(Date.now() + 5000) },
  });
  return true;
}

export async function getMerchantConversationAttachment(
  conversationId: string,
  messageId: string,
) {
  const merchant = await requireMerchantPageUser("/merchant/messages");
  const message = await prisma.communicationMessage.findFirst({
    where: {
      id: messageId,
      conversationId,
      conversation: { participantIds: { has: merchant.id } },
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

export async function getMerchantSupportTicketDetail(ticketId: string) {
  const merchant = await requireMerchantPageUser("/merchant/support");
  const ticket = await prisma.supportTicket.findFirst({
    where: {
      id: ticketId,
      OR: [{ requesterId: merchant.id }, { assignedToId: merchant.id }],
    },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 200 } },
  });
  if (!ticket) return null;
  const ids = [
    ...new Set([
      ...ticket.messages.map((message) => message.senderId),
      ...(ticket.requesterId ? [ticket.requesterId] : []),
      ...(ticket.assignedToId ? [ticket.assignedToId] : []),
    ]),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  return {
    ...ticket,
    messages: ticket.messages.map((message) => ({
      ...message,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

const MERCHANT_AUDIT_PAGE_SIZE = 25;

function getAuditPage(page: number | undefined) {
  return Math.max(1, Math.min(Number.isSafeInteger(page) ? page ?? 1 : 1, 10000));
}

export async function getMerchantAuditData(pageOptions: {
  login?: number;
  sessions?: number;
  devices?: number;
  activity?: number;
} = {}) {
  const merchant = await requireMerchantPageUser("/merchant/audit");
  const [staffChanges, staffAudits, accessChanges, memberships, historicalStaffIds, stockMovements, payoutRequests] =
    await prisma.$transaction([
      prisma.merchantStaff.findMany({
        where: { merchantId: merchant.id },
        select: {
          id: true,
          role: true,
          status: true,
          updatedAt: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.merchantStaffAudit.findMany({
        where: { merchantId: merchant.id },
        select: {
          id: true,
          action: true,
          targetId: true,
          detail: true,
          success: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
          target: { select: { name: true, email: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
      }),
      prisma.merchantAccessAudit.findMany({
        where: { targetId: merchant.id },
        include: { actor: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.merchantStaff.findMany({
        where: { merchantId: merchant.id },
        select: { userId: true },
      }),
      prisma.merchantStaffAudit.findMany({
        where: { merchantId: merchant.id },
        select: { targetId: true },
        distinct: ["targetId"],
      }),
      prisma.productStockMovement.findMany({
        where: { product: { is: { ownerId: merchant.id } } },
        select: { id: true, productName: true, type: true, quantityChange: true, reason: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.merchantPayout.findMany({
        where: { merchantId: merchant.id },
        select: { id: true, amount: true, status: true, requestedAt: true, processedAt: true },
        orderBy: { requestedAt: "desc" },
        take: 100,
      }),
    ]);
  const memberIds = [
    ...new Set([
      merchant.id,
      ...memberships.map((membership) => membership.userId),
      ...historicalStaffIds.map((entry) => entry.targetId),
    ]),
  ];
  const loginPage = getAuditPage(pageOptions.login);
  const sessionPage = getAuditPage(pageOptions.sessions);
  const devicePage = getAuditPage(pageOptions.devices);
  const activityPage = getAuditPage(pageOptions.activity);
  const [loginEvents, loginEventsTotal, sessions, sessionsTotal, devices, devicesTotal, activityEvents, activityEventsTotal] =
    await prisma.$transaction([
      prisma.loginEvent.findMany({
        where: { userId: { in: memberIds } },
        select: {
          id: true,
          email: true,
          outcome: true,
          reason: true,
          ipAddress: true,
          userAgent: true,
          deviceName: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: MERCHANT_AUDIT_PAGE_SIZE,
        skip: (loginPage - 1) * MERCHANT_AUDIT_PAGE_SIZE,
      }),
      prisma.loginEvent.count({ where: { userId: { in: memberIds } } }),
      prisma.securitySession.findMany({
        where: { userId: { in: memberIds } },
        select: {
          id: true,
          deviceName: true,
          ipAddress: true,
          userAgent: true,
          isRevoked: true,
          lastSeenAt: true,
          expiresAt: true,
          createdAt: true,
          revokedAt: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
        take: MERCHANT_AUDIT_PAGE_SIZE,
        skip: (sessionPage - 1) * MERCHANT_AUDIT_PAGE_SIZE,
      }),
      prisma.securitySession.count({ where: { userId: { in: memberIds } } }),
      prisma.securityDevice.findMany({
        where: { userId: { in: memberIds } },
        select: {
          id: true,
          deviceName: true,
          lastIpAddress: true,
          trusted: true,
          blocked: true,
          lastSeenAt: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
        take: MERCHANT_AUDIT_PAGE_SIZE,
        skip: (devicePage - 1) * MERCHANT_AUDIT_PAGE_SIZE,
      }),
      prisma.securityDevice.count({ where: { userId: { in: memberIds } } }),
      prisma.merchantActivityAudit.findMany({
        where: { merchantId: merchant.id },
        select: {
          id: true,
          entityType: true,
          entityId: true,
          entityLabel: true,
          action: true,
          details: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: MERCHANT_AUDIT_PAGE_SIZE,
        skip: (activityPage - 1) * MERCHANT_AUDIT_PAGE_SIZE,
      }),
      prisma.merchantActivityAudit.count({ where: { merchantId: merchant.id } }),
    ]);
  return {
    staffChanges,
    staffAudits,
    accessChanges,
    loginEvents,
    loginEventsTotal,
    loginPage,
    sessions,
    sessionsTotal,
    sessionPage,
    devices,
    devicesTotal,
    devicePage,
    activityEvents,
    activityEventsTotal,
    activityPage,
    pageSize: MERCHANT_AUDIT_PAGE_SIZE,
    stockMovements,
    payoutRequests,
  };
}
