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
      items: { select: { sellerId: true } },
    },
  });
  if (!order) throw new Error("Cannot notify about an order that does not exist");

  const merchantIds = [
    ...new Set(
      order.items
        .map(({ sellerId }) => sellerId)
        .filter((sellerId): sellerId is string => Boolean(sellerId)),
    ),
  ];
  const [merchants, merchantPreferences] = await Promise.all([
    transaction.user.findMany({
      where: { id: { in: merchantIds }, role: "seller" },
      select: { id: true, email: true },
    }),
    transaction.merchantPreference.findMany({
      where: { merchantId: { in: merchantIds } },
      select: {
        merchantId: true,
        notificationEmail: true,
        notificationInApp: true,
        language: true,
      },
    }),
  ]);
  const preferencesByMerchant = new Map(
    merchantPreferences.map((preference) => [preference.merchantId, preference]),
  );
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

  const emailRecipients = [
    ...(order.notifyByEmail
      ? [{ id: order.customerId, email: order.customer.email, recipientType: "customer" as const, language }]
      : []),
    ...merchants.flatMap((merchant) => {
      const preference = preferencesByMerchant.get(merchant.id);
      if (preference?.notificationEmail === false) return [];
      return [{
        id: merchant.id,
        email: merchant.email,
        recipientType: "merchant" as const,
        language: (preference?.language ?? "en") as Language,
      }];
    }),
  ];
  if (emailRecipients.length) {
    const emailConfigured = await isEmailConfigured(transaction);
    for (const recipient of emailRecipients) {
      const recipientCopy = getOrderNotificationCopy(
        event,
        recipient.language,
        order.id.slice(-8).toUpperCase(),
        recipient.recipientType,
      );
      notifications.push({
        orderId,
        customerId: order.customerId,
        ...(recipient.recipientType === "merchant"
          ? {
              merchantId: recipient.id,
              recipientType: "merchant",
              recipientKey: recipient.id,
            }
          : { recipientType: "customer", recipientKey: "customer" }),
        channel: OrderNotificationChannel.email,
        status: recipient.email && emailConfigured
          ? OrderNotificationStatus.pending
          : OrderNotificationStatus.unavailable,
        eventType: event,
        title: recipientCopy.title,
        body: recipientCopy.body,
        recipient: recipient.email,
        error: !recipient.email
          ? "Recipient email address is not available"
          : emailConfigured
            ? null
            : "Email provider is not configured",
      });
    }
  }

  if (merchantIds.length) {
    await transaction.merchantNotification.createMany({
      data: merchants.flatMap((merchant) => {
        const preference = preferencesByMerchant.get(merchant.id);
        if (preference?.notificationInApp === false) return [];
        const merchantCopy = getOrderNotificationCopy(
          event,
          (preference?.language ?? "en") as Language,
          order.id.slice(-8).toUpperCase(),
          "merchant",
        );
        return [{
          merchantId: merchant.id,
          title: merchantCopy.title,
          message: merchantCopy.body,
          type: event === "placed" ? "order_new" : "order_update",
          linkUrl: `/merchant/orders/${encodeURIComponent(order.id)}`,
        }];
      }),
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
