import "server-only";

import { prisma } from "@/lib/prisma";
import { requireSuperAdminPageUser } from "@/lib/authorization";

export async function getSuperAdminOrderNotifications() {
  await requireSuperAdminPageUser("/super-admin/communication/notifications");
  return prisma.orderNotification.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: {
      id: true,
      orderId: true,
      recipientType: true,
      channel: true,
      status: true,
      title: true,
      recipient: true,
      error: true,
      createdAt: true,
    },
  });
}

export async function getSuperAdminOrderNotificationDetail(id: string) {
  await requireSuperAdminPageUser("/super-admin/communication/notifications");
  return prisma.orderNotification.findUnique({
    where: { id },
    select: {
      id: true,
      orderId: true,
      recipientType: true,
      channel: true,
      status: true,
      eventType: true,
      title: true,
      body: true,
      recipient: true,
      error: true,
      readAt: true,
      sentAt: true,
      processingAt: true,
      createdAt: true,
      customer: { select: { name: true, email: true } },
      merchant: { select: { name: true, email: true } },
    },
  });
}
