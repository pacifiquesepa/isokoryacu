import "server-only";

import {
  OrderStatus,
  Prisma,
  type SupportTicketRecipient,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  requireMerchantPageUser,
  requireMerchantWorkspaceUser,
} from "@/lib/authorization";
import {
  conversationMessagePageSize,
  getEarlierConversationMessages,
  isAnotherConversationParticipantOnline,
  touchConversationPresence,
} from "@/lib/data-access/conversation-presence";

export type MerchantCustomerSegment = "all" | "new" | "repeat";

const merchantCustomerPageSize = 25;

function getCustomerPage(page: number) {
  const currentPage =
    Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100_000) : 1;
  return {
    page: currentPage,
    pageSize: merchantCustomerPageSize,
    offset: (currentPage - 1) * merchantCustomerPageSize,
  };
}

export async function getMerchantCustomers(
  segment: MerchantCustomerSegment = "all",
  requestedPage = 1,
) {
  const merchant = await requireMerchantPageUser("/merchant/customers");
  const { page, pageSize, offset } = getCustomerPage(requestedPage);
  const newCustomerSince = new Date();
  newCustomerSince.setUTCDate(newCustomerSince.getUTCDate() - 30);
  const segmentFilter =
    segment === "repeat"
      ? Prisma.sql`cm.orders > 1`
      : segment === "new"
        ? Prisma.sql`cm.orders = 1 AND cm."firstPurchase" >= ${newCustomerSince}`
        : Prisma.sql`TRUE`;
  const rows = await prisma.$queryRaw<{
    totalCustomers: number;
    newCustomers: number;
    repeatCustomers: number;
    customerId: string | null;
    name: string | null;
    phone: string | null;
    orders: number | null;
    activeOrders: number | null;
    units: number | null;
    purchases: number | null;
    firstPurchase: Date | null;
    lastPurchase: Date | null;
  }[]>(Prisma.sql`
    WITH customer_metrics AS (
      SELECT
        o."customerId",
        COUNT(DISTINCT o."id")::int AS orders,
        COUNT(DISTINCT o."id") FILTER (
          WHERE o."status" IN (
            ${OrderStatus.pending}::"OrderStatus",
            ${OrderStatus.confirmed}::"OrderStatus",
            ${OrderStatus.processing}::"OrderStatus",
            ${OrderStatus.shipped}::"OrderStatus",
            ${OrderStatus.delivered}::"OrderStatus"
          )
        )::int AS "activeOrders",
        COALESCE(SUM(oi."quantity"), 0)::int AS units,
        COALESCE(SUM(oi."lineTotal"), 0)::double precision AS purchases,
        MIN(o."createdAt") AS "firstPurchase",
        MAX(o."createdAt") AS "lastPurchase"
      FROM "Order" o
      INNER JOIN "OrderItem" oi
        ON oi."orderId" = o."id" AND oi."sellerId" = ${merchant.id}
      WHERE o."status" <> ${OrderStatus.cancelled}::"OrderStatus"
      GROUP BY o."customerId"
    ),
    customer_counts AS (
      SELECT
        COUNT(*)::int AS "totalCustomers",
        COUNT(*) FILTER (
          WHERE cm.orders = 1 AND cm."firstPurchase" >= ${newCustomerSince}
        )::int AS "newCustomers",
        COUNT(*) FILTER (WHERE cm.orders > 1)::int AS "repeatCustomers"
      FROM customer_metrics cm
    ),
    filtered_customers AS (
      SELECT
        u."id" AS "customerId",
        u."name",
        u."phone",
        cm.orders,
        cm."activeOrders",
        cm.units,
        cm.purchases,
        cm."firstPurchase",
        cm."lastPurchase"
      FROM customer_metrics cm
      INNER JOIN "User" u ON u."id" = cm."customerId"
      WHERE (${segmentFilter})
      ORDER BY cm."lastPurchase" DESC, u."id" ASC
      LIMIT ${pageSize} OFFSET ${offset}
    )
    SELECT customer_counts.*, filtered_customers.*
    FROM customer_counts
    LEFT JOIN filtered_customers ON TRUE
    ORDER BY filtered_customers."lastPurchase" DESC NULLS LAST,
      filtered_customers."customerId" ASC
  `);
  const summary = rows[0];
  if (!summary) {
    throw new Error("Merchant customer summary query returned no rows");
  }
  const customers = rows.flatMap((row) => {
    if (row.customerId === null) return [];
    if (
      row.name === null ||
      row.orders === null ||
      row.activeOrders === null ||
      row.units === null ||
      row.purchases === null ||
      row.firstPurchase === null ||
      row.lastPurchase === null
    ) {
      throw new Error("Merchant customer summary row is incomplete");
    }
    return [{
      id: row.customerId,
      name: row.name,
      phone: row.activeOrders > 0 ? row.phone : null,
      hasActiveOrder: row.activeOrders > 0,
      orders: row.orders,
      units: row.units,
      purchases: row.purchases,
      firstPurchase: row.firstPurchase,
      lastPurchase: row.lastPurchase,
    }];
  });
  const total =
    segment === "new"
      ? summary.newCustomers
      : segment === "repeat"
        ? summary.repeatCustomers
        : summary.totalCustomers;
  return {
    customers,
    total,
    totalCustomers: summary.totalCustomers,
    newCustomers: summary.newCustomers,
    repeatCustomers: summary.repeatCustomers,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getMerchantCustomerPurchaseHistory(
  requestedPage = 1,
  customerId?: string,
) {
  const merchant = await requireMerchantPageUser("/merchant/customers/history");
  const { page, pageSize, offset } = getCustomerPage(requestedPage);
  const where: Prisma.OrderItemWhereInput = {
    sellerId: merchant.id,
    order: {
      is: {
        status: { not: OrderStatus.cancelled },
        ...(customerId ? { customerId } : {}),
      },
    },
  };
  const customerWhere: Prisma.UserWhereInput | undefined = customerId
    ? {
        id: customerId,
        orders: {
          some: {
            status: { not: OrderStatus.cancelled },
            items: { some: { sellerId: merchant.id } },
          },
        },
      }
    : undefined;
  const [total, purchases, customer] = await Promise.all([
    prisma.orderItem.count({ where }),
    prisma.orderItem.findMany({
      where,
      select: {
        id: true,
        productName: true,
        quantity: true,
        lineTotal: true,
        order: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            currency: true,
            customer: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ order: { createdAt: "desc" } }, { id: "desc" }],
      skip: offset,
      take: pageSize,
    }),
    customerWhere
      ? prisma.user.findFirst({
          where: customerWhere,
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
  ]);
  return {
    purchases,
    customer,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getMerchantCustomerReviews(
  requestedPage = 1,
  customerId?: string,
) {
  const merchant = await requireMerchantPageUser("/merchant/customers/reviews");
  const { page, pageSize, offset } = getCustomerPage(requestedPage);
  const where: Prisma.ProductReviewWhereInput = {
    product: { is: { ownerId: merchant.id } },
    reviewer: {
      is: {
        orders: {
          some: {
            status: { not: OrderStatus.cancelled },
            items: { some: { sellerId: merchant.id } },
          },
        },
      },
    },
    ...(customerId ? { reviewerId: customerId } : {}),
  };
  const [total, reviews] = await Promise.all([
    prisma.productReview.count({ where }),
    prisma.productReview.findMany({
      where,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        reviewer: { select: { id: true, name: true } },
        product: { select: { id: true, name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: offset,
      take: pageSize,
    }),
  ]);
  return {
    reviews,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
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
    campaignEventCounts,
    featuredRequests,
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
    prisma.marketingCampaignEvent.groupBy({
      by: ["campaignId", "type"],
      where: { campaign: { merchantId: merchant.id } },
      orderBy: [{ campaignId: "asc" }, { type: "asc" }],
      _count: { _all: true },
    }),
    prisma.featuredProductRequest.findMany({
      where: { merchantId: merchant.id },
      include: {
        product: { select: { id: true, name: true, isFeatured: true } },
        reviewedBy: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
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
    campaignEventCounts,
    featuredRequests,
  };
}

export async function getMerchantCommunicationData(
  filter: "all" | "customer" | "admin" = "all",
) {
  const merchant = await requireMerchantWorkspaceUser("messages.view");
  const roleFilter =
    filter === "customer"
      ? Prisma.sql`u."role"::text = 'customer'`
      : filter === "admin"
        ? Prisma.sql`u."role"::text IN ('admin', 'super_admin')`
        : null;
  const matchingIds = roleFilter
    ? await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT c."id"
        FROM "CommunicationConversation" c
        WHERE c."participantIds" @> ARRAY[${merchant.id}]::text[]
          AND EXISTS (
            SELECT 1
            FROM unnest(c."participantIds") AS participant("userId")
            INNER JOIN "User" u ON u."id" = participant."userId"
            WHERE participant."userId" <> ${merchant.id}
              AND (${roleFilter})
          )
        ORDER BY c."lastMessageAt" DESC NULLS LAST, c."createdAt" DESC
        LIMIT 100
      `)
    : null;
  if (matchingIds && matchingIds.length === 0) {
    return { conversations: [] };
  }
  const conversations = await prisma.communicationConversation.findMany({
    where: {
      participantIds: { has: merchant.id },
      ...(matchingIds ? { id: { in: matchingIds.map(({ id }) => id) } } : {}),
    },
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
    ...new Set(conversations.flatMap((row) => row.participantIds)),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: participantIds } },
    select: { id: true, name: true, email: true, role: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));
  const rows = conversations.map((conversation) => ({
    ...conversation,
    participants: conversation.participantIds
      .map((id) => userMap.get(id))
      .filter((user): user is (typeof users)[number] => Boolean(user)),
  }));
  return {
    conversations: rows,
  };
}

export async function getMerchantAdminContacts() {
  await requireMerchantWorkspaceUser("messages.view");
  return prisma.user.findMany({
    where: {
      role: "admin",
      isActive: true,
      isSuspended: false,
      isAnonymized: false,
    },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
    take: 100,
  });
}

export async function createMerchantAdminConversation(
  adminId: string,
  subject: string,
  body: string,
) {
  const merchant = await requireMerchantWorkspaceUser("messages.manage");
  const admin = await prisma.user.findFirst({
    where: {
      id: adminId,
      role: "admin",
      isActive: true,
      isSuspended: false,
      isAnonymized: false,
    },
    select: { id: true },
  });
  if (!admin) return null;
  return prisma.communicationConversation.create({
    data: {
      subject,
      type: "staff",
      participantIds: [merchant.id, admin.id],
      lastMessageAt: new Date(),
      messages: {
        create: {
          senderId: merchant.actorId,
          body,
        },
      },
    },
    select: { id: true },
  });
}

export async function getMerchantSupportTickets(
  recipientRole?: SupportTicketRecipient,
) {
  const merchant = await requireMerchantWorkspaceUser("support.manage");
  return prisma.supportTicket.findMany({
    where: {
      ...(recipientRole ? { recipientRole } : {}),
      OR: [
        { requesterId: merchant.id },
        { assignedToId: merchant.actorId },
      ],
    },
    include: { _count: { select: { messages: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function getMerchantConversationDetail(conversationId: string) {
  const merchant = await requireMerchantWorkspaceUser("messages.view");
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId,
      senderId: { notIn: [merchant.id, merchant.actorId] },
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
  const participants = await prisma.user.findMany({
    where: { id: { in: [...new Set([...conversation.participantIds, ...senderIds])] } },
    select: { id: true, name: true, email: true },
  });
  const userMap = new Map(participants.map((participant) => [participant.id, participant]));
  return {
    ...conversation,
    hasOlder,
    isOtherParticipantOnline: await isAnotherConversationParticipantOnline(
      conversation.id,
      [merchant.id, merchant.actorId],
    ),
    messages: visibleMessages.map((message) => ({
      ...message,
      senderName: userMap.get(message.senderId)?.name ?? null,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

export async function getMerchantConversationUpdates(conversationId: string) {
  const merchant = await requireMerchantWorkspaceUser("messages.view");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id } },
    select: { id: true, status: true },
  });
  if (!conversation) return null;
  await touchConversationPresence(conversation.id, merchant.id, merchant.actorId);
  await prisma.communicationMessage.updateMany({
    where: {
      conversationId: conversation.id,
      senderId: { notIn: [merchant.id, merchant.actorId] },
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
        userId: { notIn: [merchant.id, merchant.actorId] },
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
      [merchant.id, merchant.actorId],
    ),
    isOpen: conversation.status === "open",
  };
}

export async function getMerchantConversationHistory(
  conversationId: string,
  beforeMessageId: string,
) {
  const merchant = await requireMerchantWorkspaceUser("messages.view");
  return getEarlierConversationMessages(
    conversationId,
    merchant.id,
    beforeMessageId,
  );
}

export async function addMerchantConversationMessage(
  conversationId: string,
  input: {
    body: string;
    attachment?: { data: Uint8Array; name: string; type: string };
  },
) {
  const merchant = await requireMerchantWorkspaceUser("messages.manage");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id }, status: "open" },
    select: { id: true },
  });
  if (!conversation) return null;
  const now = new Date();
  return prisma.$transaction(async (transaction) => {
    await transaction.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: merchant.actorId },
    });
    await transaction.communicationMessage.create({
      data: {
        conversationId: conversation.id,
        senderId: merchant.actorId,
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

export async function setMerchantConversationTyping(
  conversationId: string,
  isTyping: boolean,
) {
  const merchant = await requireMerchantWorkspaceUser("messages.manage");
  const conversation = await prisma.communicationConversation.findFirst({
    where: { id: conversationId, participantIds: { has: merchant.id }, status: "open" },
    select: { id: true },
  });
  if (!conversation) return false;
  if (!isTyping) {
    await prisma.conversationTyping.deleteMany({
      where: { conversationId: conversation.id, userId: merchant.actorId },
    });
    return true;
  }
  await prisma.conversationTyping.upsert({
    where: {
      conversationId_userId: {
        conversationId: conversation.id,
        userId: merchant.actorId,
      },
    },
    create: {
      conversationId: conversation.id,
      userId: merchant.actorId,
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
  const merchant = await requireMerchantWorkspaceUser("messages.view");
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
  const merchant = await requireMerchantWorkspaceUser("support.manage");
  const ticket = await prisma.supportTicket.findFirst({
    where: {
      id: ticketId,
      OR: [
        { requesterId: merchant.id },
        { assignedToId: merchant.actorId },
      ],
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
    canReply: ticket.requesterId === merchant.id,
    messages: ticket.messages.map((message) => ({
      ...message,
      sender: userMap.get(message.senderId) ?? null,
    })),
  };
}

export async function addMerchantSupportTicketMessage(
  ticketId: string,
  body: string,
) {
  const merchant = await requireMerchantWorkspaceUser("support.manage");
  const ticket = await prisma.supportTicket.findFirst({
    where: {
      id: ticketId,
      requesterId: merchant.id,
      status: { notIn: ["resolved", "closed"] },
    },
    select: { id: true },
  });
  if (!ticket) return null;
  return prisma.$transaction(async (transaction) => {
    const message = await transaction.supportTicketMessage.create({
      data: { ticketId: ticket.id, senderId: merchant.actorId, body },
    });
    await transaction.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "open", assignedToId: null },
    });
    return message;
  });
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
  const [staffChanges, staffAudits, accessChanges, memberships, historicalStaffIds, stockMovements, payoutRequests, orderEvents] =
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
      prisma.merchantOrderFulfillmentEvent.findMany({
        where: {
          fulfillment: {
            sellerId: merchant.id,
          },
        },
        select: {
          id: true,
          eventType: true,
          note: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
          fulfillment: {
            select: {
              status: true,
              orderId: true,
              carrier: true,
              trackingNumber: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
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
    orderEvents,
  };
}
