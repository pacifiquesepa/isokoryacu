import "server-only";

import {
  OrderNotificationChannel,
  OrderNotificationStatus,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  publishPendingOrderEmails,
  publishPendingWishlistAlertEmails,
} from "@/lib/notifications/vercel-email-queue";

export async function getOrderNotificationOutboxStatus() {
  const statuses = await prisma.orderNotification.groupBy({
    by: ["status"],
    where: { channel: OrderNotificationChannel.email },
    _count: { _all: true },
  });
  const count = (status: OrderNotificationStatus) =>
    statuses.find((entry) => entry.status === status)?._count._all ?? 0;
  return {
    pending: count(OrderNotificationStatus.pending),
    processing: count(OrderNotificationStatus.processing),
    failed: count(OrderNotificationStatus.failed),
    unavailable: count(OrderNotificationStatus.unavailable),
    sent: count(OrderNotificationStatus.sent),
  };
}

export async function dispatchOrderNotifications(
  orderId: string,
  eventType: string,
) {
  const statuses = await prisma.orderNotification.groupBy({
    by: ["status"],
    where: {
      orderId,
      eventType,
      channel: OrderNotificationChannel.email,
    },
    _count: { _all: true },
  });
  const count = (status: OrderNotificationStatus) =>
    statuses.find((entry) => entry.status === status)?._count._all ?? 0;
  return {
    sent: count(OrderNotificationStatus.sent),
    failed: count(OrderNotificationStatus.failed),
    unavailable: count(OrderNotificationStatus.unavailable),
    queued:
      count(OrderNotificationStatus.pending) +
      count(OrderNotificationStatus.processing),
  };
}

export async function dispatchOrderNotificationsSafely(
  orderId: string,
  eventType: string,
) {
  try {
    const queued = await publishPendingOrderEmails(orderId, eventType);
    if (queued.failed > 0) {
      throw new Error(`${queued.failed} order email(s) could not be queued`);
    }
    return {
      delivery: await dispatchOrderNotifications(orderId, eventType),
      warning: null,
    };
  } catch (caught) {
    const message =
      caught instanceof Error
        ? caught.message
        : "Notification delivery could not be recorded";
    console.error("Could not process order notifications", {
      orderId,
      eventType,
      error: message,
    });
    return {
      delivery: null,
      warning: "Order saved, but notification delivery status could not be updated.",
    };
  }
}

export async function dispatchCustomerWishlistAlertEmailsSafely() {
  try {
    const queued = await publishPendingWishlistAlertEmails();
    if (queued.failed > 0) {
      console.error("Some wishlist alert emails could not be queued", queued);
    }
    return queued;
  } catch (error) {
    console.error("Could not queue pending wishlist alert emails", error);
    return { accepted: 0, failed: 1 };
  }
}

export async function retryOrderNotification(id: string) {
  const result = await prisma.orderNotification.updateMany({
    where: {
      id,
      channel: OrderNotificationChannel.email,
      orderId: { not: null },
      status: {
        in: [
          OrderNotificationStatus.failed,
          OrderNotificationStatus.unavailable,
        ],
      },
    },
    data: {
      status: OrderNotificationStatus.pending,
      processingAt: null,
      error: null,
    },
  });
  if (result.count !== 1) return null;

  const notification = await prisma.orderNotification.findUnique({
    where: { id },
    select: { orderId: true, eventType: true },
  });
  if (!notification?.orderId) return null;
  const queued = await publishPendingOrderEmails(
    notification.orderId,
    notification.eventType,
    `retry-${randomUUID()}`,
  );
  if (queued.failed > 0) {
    throw new Error(`${queued.failed} order email(s) could not be queued`);
  }
  return dispatchOrderNotifications(
    notification.orderId,
    notification.eventType,
  );
}
