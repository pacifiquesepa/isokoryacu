import "server-only";

import { OrderNotificationChannel, OrderNotificationStatus } from "@prisma/client";
import { SMTPClient } from "emailjs";
import { prisma } from "@/lib/prisma";
import { customerWishlistAlertTypes } from "@/lib/customer-wishlist-alerts";

const staleProcessingAfterMs = 10 * 60 * 1000;
const maxDeliveryAttempts = 5;

class ProviderConfigurationError extends Error {}

async function getSmtpConfiguration() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
    select: {
      emailEnabled: true,
      smtpHost: true,
      smtpPort: true,
      smtpSecure: true,
      smtpUser: true,
      smtpFromName: true,
      smtpFromEmail: true,
    },
  });
  if (settings && !settings.emailEnabled) {
    throw new ProviderConfigurationError("Email delivery is disabled");
  }

  const host = settings?.smtpHost || process.env.SMTP_HOST;
  const port = settings?.smtpPort ?? Number(process.env.SMTP_PORT);
  const secure = settings?.smtpSecure ?? process.env.SMTP_SECURE?.toLowerCase() === "true";
  const user = settings?.smtpUser || process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = settings?.smtpFromEmail
    ? `"${settings.smtpFromName}" <${settings.smtpFromEmail}>`
    : process.env.SMTP_FROM;
  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !user ||
    !password ||
    !from
  ) {
    throw new ProviderConfigurationError("SMTP email provider is not configured");
  }
  return { host, port, secure, user, password, from };
}

function getApplicationBaseUrl() {
  const configuredUrl =
    process.env.NEXTAUTH_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!configuredUrl) {
    throw new ProviderConfigurationError("Production site URL is not configured");
  }
  return configuredUrl.startsWith("http")
    ? configuredUrl
    : `https://${configuredUrl}`;
}

function getNotificationUrl(notification: {
  orderId: string | null;
  recipientType: "customer" | "merchant";
  eventType: string;
}) {
  const baseUrl = getApplicationBaseUrl();
  if (notification.orderId) {
    const path =
      notification.recipientType === "merchant" ? "/merchant/orders" : "/orders";
    return new URL(
      `${path}/${encodeURIComponent(notification.orderId)}`,
      baseUrl,
    ).toString();
  }
  if (
    notification.recipientType === "customer" &&
    customerWishlistAlertTypes.some((type) => type === notification.eventType)
  ) {
    return new URL("/account/wishlist", baseUrl).toString();
  }
  throw new ProviderConfigurationError("Notification destination is unavailable");
}

async function sendOrderEmail(notification: {
  orderId: string | null;
  recipientType: "customer" | "merchant";
  eventType: string;
  recipient: string | null;
  title: string;
  body: string;
}) {
  if (!notification.recipient) {
    throw new ProviderConfigurationError("Recipient email address is not available");
  }
  const config = await getSmtpConfiguration();
  const client = new SMTPClient({
    host: config.host,
    port: config.port,
    ssl: config.secure,
    tls: !config.secure,
    user: config.user,
    password: config.password,
    timeout: 10_000,
  });
  try {
    await client.sendAsync({
      from: config.from,
      to: notification.recipient,
      subject: notification.title,
      text: `${notification.body}\n\n${getNotificationUrl(notification)}`,
    });
  } finally {
    client.smtp.close();
  }
}

export async function processOrderEmailNotification(
  notificationId: string,
  deliveryCount: number,
) {
  const notification = await prisma.orderNotification.findUnique({
    where: { id: notificationId },
    select: {
      id: true,
      orderId: true,
      recipientType: true,
      channel: true,
      status: true,
      eventType: true,
      processingAt: true,
      recipient: true,
      title: true,
      body: true,
    },
  });
  if (
    !notification ||
    notification.channel !== OrderNotificationChannel.email ||
    notification.status === OrderNotificationStatus.sent
  ) {
    return "skipped" as const;
  }

  if (notification.status === OrderNotificationStatus.processing) {
    const staleBefore = new Date(Date.now() - staleProcessingAfterMs);
    const staleClaim = await prisma.orderNotification.updateMany({
      where: {
        id: notification.id,
        status: OrderNotificationStatus.processing,
        OR: [
          { processingAt: null },
          { processingAt: { lt: staleBefore } },
        ],
      },
      data: { status: OrderNotificationStatus.pending, processingAt: null },
    });
    if (staleClaim.count === 0) return "busy" as const;
  }
  if (
    notification.status !== OrderNotificationStatus.pending &&
    notification.status !== OrderNotificationStatus.processing
  ) {
    return "skipped" as const;
  }

  const claim = await prisma.orderNotification.updateMany({
    where: {
      id: notification.id,
      channel: OrderNotificationChannel.email,
      status: OrderNotificationStatus.pending,
    },
    data: {
      status: OrderNotificationStatus.processing,
      processingAt: new Date(),
      error: null,
    },
  });
  if (claim.count !== 1) {
    const current = await prisma.orderNotification.findUnique({
      where: { id: notification.id },
      select: { status: true },
    });
    return current?.status === OrderNotificationStatus.processing
      ? "busy" as const
      : "skipped" as const;
  }

  try {
    await sendOrderEmail(notification);
    await prisma.orderNotification.updateMany({
      where: {
        id: notification.id,
        status: OrderNotificationStatus.processing,
      },
      data: {
        status: OrderNotificationStatus.sent,
        sentAt: new Date(),
        processingAt: null,
        error: null,
      },
    });
    return "sent" as const;
  } catch (error) {
    const unavailable = error instanceof ProviderConfigurationError;
    const willRetry = !unavailable && deliveryCount < maxDeliveryAttempts;
    const status = unavailable
      ? OrderNotificationStatus.unavailable
      : willRetry
        ? OrderNotificationStatus.pending
        : OrderNotificationStatus.failed;
    const message = error instanceof Error ? error.message : "Email delivery failed";
    await prisma.orderNotification.updateMany({
      where: {
        id: notification.id,
        status: OrderNotificationStatus.processing,
      },
      data: {
        status,
        processingAt: null,
        error: message.slice(0, 500),
      },
    });
    if (!willRetry) {
      console.error("Order email delivery failed", {
        notificationId: notification.id,
        status,
        error: message,
      });
    } else {
      console.warn("Order email delivery will be retried", {
        notificationId: notification.id,
        deliveryCount,
        error: message,
      });
    }
    return willRetry
      ? "retry" as const
      : status === OrderNotificationStatus.unavailable
        ? "unavailable" as const
        : "failed" as const;
  }
}
