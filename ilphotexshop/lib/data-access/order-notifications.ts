import "server-only";

import {
  OrderNotificationChannel,
  OrderNotificationStatus,
  Prisma,
} from "@prisma/client";
import { getOrderNotificationCopy, type OrderNotificationEvent } from "@/lib/order-notification-copy";
import type { Language } from "@/lib/marketplace-i18n";

async function isEmailConfigured(transaction: Prisma.TransactionClient) {
  const settings = await transaction.systemSettings.findUnique({
    where: { id: "default" },
    select: { emailEnabled: true, smtpHost: true, smtpPort: true, smtpUser: true, smtpFromEmail: true },
  });
  if (settings && !settings.emailEnabled) return false;
  const host = settings?.smtpHost || process.env.SMTP_HOST;
  const port = settings?.smtpPort ?? Number(process.env.SMTP_PORT);
  const user = settings?.smtpUser || process.env.SMTP_USER;
  const from = settings?.smtpFromEmail || process.env.SMTP_FROM;
  return Boolean(
    host &&
      Number.isInteger(port) &&
      port > 0 &&
      port <= 65535 &&
      user &&
      process.env.SMTP_PASSWORD &&
      from,
  );
}

export async function enqueueOrderNotifications(
  transaction: Prisma.TransactionClient,
  orderId: string,
  event: OrderNotificationEvent,
) {
  const order = await transaction.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      customerId: true,
      deliveryPhone: true,
      notifyByEmail: true,
      notifyByWhatsapp: true,
      notificationLanguage: true,
      customer: { select: { email: true } },
    },
  });
  if (!order) throw new Error("Cannot notify about an order that does not exist");

  const language = order.notificationLanguage as Language;
  const copy = getOrderNotificationCopy(
    event,
    language,
    order.id.slice(-8).toUpperCase(),
  );
  const now = new Date();
  const notifications: Prisma.OrderNotificationCreateManyInput[] = [
    {
      orderId,
      customerId: order.customerId,
      channel: OrderNotificationChannel.in_app,
      status: OrderNotificationStatus.sent,
      eventType: event,
      title: copy.title,
      body: copy.body,
      sentAt: now,
    },
  ];

  if (order.notifyByEmail) {
    const emailConfigured = await isEmailConfigured(transaction);
    notifications.push({
      orderId,
      customerId: order.customerId,
      channel: OrderNotificationChannel.email,
      status: order.customer.email && emailConfigured
        ? OrderNotificationStatus.pending
        : OrderNotificationStatus.unavailable,
      eventType: event,
      title: copy.title,
      body: copy.body,
      recipient: order.customer.email,
      error: !order.customer.email
        ? "Customer email address is not available"
        : emailConfigured
          ? null
          : "Email provider is not configured",
    });
  }

  if (order.notifyByWhatsapp) {
    notifications.push({
      orderId,
      customerId: order.customerId,
      channel: OrderNotificationChannel.whatsapp,
      status: OrderNotificationStatus.unavailable,
      eventType: event,
      title: copy.title,
      body: copy.body,
      recipient: order.deliveryPhone,
      error: "WhatsApp delivery is disabled; select email for order updates",
    });
  }

  await transaction.orderNotification.createMany({
    data: notifications,
    skipDuplicates: true,
  });
}
