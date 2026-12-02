import "server-only";

import { sendBatch } from "@vercel/queue";
import { OrderNotificationChannel, OrderNotificationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { customerWishlistAlertTypes } from "@/lib/customer-wishlist-alerts";

export const ORDER_NOTIFICATION_TOPIC = "order-notifications";

type PendingNotification = {
  id: string;
};

export type QueuePublishResult = {
  accepted: number;
  failed: number;
};

async function publishNotifications(
  notifications: PendingNotification[],
  idempotencySuffix: string,
): Promise<QueuePublishResult> {
  if (notifications.length === 0) return { accepted: 0, failed: 0 };

  const results = await sendBatch(
    ORDER_NOTIFICATION_TOPIC,
    notifications.map(({ id }) => ({
      payload: { type: "order-email", notificationId: id },
      idempotencyKey: `${id}:${idempotencySuffix}`,
    })),
    { region: process.env.VERCEL_REGION || "iad1" },
  );
  const failures = results.flatMap((result, index) =>
    result.status === "failed"
      ? [{ notificationId: notifications[index].id, statusCode: result.statusCode, error: result.error }]
      : [],
  );
  if (failures.length > 0) {
    console.error("Some order emails could not be published to Vercel Queues", {
      failedCount: failures.length,
      failures,
    });
  }
  return {
    accepted: results.length - failures.length,
    failed: failures.length,
  };
}

export async function publishPendingOrderEmails(
  orderId: string,
  eventType: string,
  attemptKey = "after-commit",
) {
  const notifications = await prisma.orderNotification.findMany({
    where: {
      orderId,
      eventType,
      channel: OrderNotificationChannel.email,
      status: OrderNotificationStatus.pending,
    },
    select: { id: true },
    take: 100,
  });
  return publishNotifications(notifications, attemptKey);
}

export async function publishPendingWishlistAlertEmails() {
  const notifications = await prisma.orderNotification.findMany({
    where: {
      orderId: null,
      eventType: { in: [...customerWishlistAlertTypes] },
      channel: OrderNotificationChannel.email,
      status: OrderNotificationStatus.pending,
    },
    select: { id: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 100,
  });
  return publishNotifications(notifications, "wishlist-alert");
}

export async function reconcilePendingOrderEmails() {
  const notifications = await prisma.orderNotification.findMany({
    where: {
      channel: OrderNotificationChannel.email,
      status: OrderNotificationStatus.pending,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
    take: 100,
  });
  const today = new Date().toISOString().slice(0, 10);
  return publishNotifications(notifications, `recovery-${today}`);
}
