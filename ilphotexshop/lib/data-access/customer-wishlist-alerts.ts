import "server-only";

import { createHash } from "node:crypto";
import {
  OrderNotificationChannel,
  OrderNotificationStatus,
  Prisma,
} from "@prisma/client";
import {
  getCustomerWishlistAlertCopy,
  getCustomerWishlistAlertTypes,
} from "@/lib/customer-wishlist-alerts";

function getRecipientKey(productId: string, customerId: string) {
  const digest = createHash("sha256")
    .update(`${productId}\0${customerId}`)
    .digest("hex");
  return `wishlist:${digest}`;
}

export async function createCustomerWishlistAlerts(
  transaction: Prisma.TransactionClient,
  input: {
    productId: string;
    previousPrice?: number;
    currentPrice?: number;
    previousStock?: number;
    currentStock?: number;
  },
) {
  const alertTypes = getCustomerWishlistAlertTypes(input);
  if (!alertTypes.length) return false;

  const product = await transaction.product.findUnique({
    where: { id: input.productId },
    select: {
      id: true,
      name: true,
      isPublished: true,
      minimumPrice: true,
      maximumPrice: true,
    },
  });
  if (
    !product?.isPublished ||
    product.minimumPrice !== null ||
    product.maximumPrice !== null
  ) {
    return false;
  }

  const favorites = await transaction.productFavorite.findMany({
    where: { productId: product.id },
    select: { userId: true },
  });
  if (!favorites.length) return false;

  const customerIds = [...new Set(favorites.map(({ userId }) => userId))];
  const [customers, preferences] = await Promise.all([
    transaction.user.findMany({
      where: { id: { in: customerIds }, role: "customer" },
      select: { id: true, email: true },
    }),
    transaction.customerPreference.findMany({
      where: { customerId: { in: customerIds } },
      select: {
        customerId: true,
        language: true,
        notificationEmail: true,
        notificationInApp: true,
      },
    }),
  ]);
  if (!customers.length) return false;

  const preferencesByCustomer = new Map(
    preferences.map((preference) => [preference.customerId, preference]),
  );
  const now = new Date();
  const notifications: Prisma.OrderNotificationCreateManyInput[] = [];

  for (const customer of customers) {
    const preference = preferencesByCustomer.get(customer.id);
    const language = preference?.language ?? "en";
    const recipientKey = getRecipientKey(product.id, customer.id);

    for (const eventType of alertTypes) {
      const copy = getCustomerWishlistAlertCopy(
        eventType,
        product.name,
        language,
      );
      if (preference?.notificationInApp !== false) {
        notifications.push({
          orderId: null,
          customerId: customer.id,
          recipientType: "customer",
          recipientKey,
          channel: OrderNotificationChannel.in_app,
          status: OrderNotificationStatus.sent,
          eventType,
          title: copy.title.slice(0, 160),
          body: copy.body.slice(0, 1000),
          sentAt: now,
        });
      }
      if (preference?.notificationEmail !== false) {
        notifications.push({
          orderId: null,
          customerId: customer.id,
          recipientType: "customer",
          recipientKey,
          channel: OrderNotificationChannel.email,
          status: customer.email
            ? OrderNotificationStatus.pending
            : OrderNotificationStatus.unavailable,
          eventType,
          title: copy.title.slice(0, 160),
          body: copy.body.slice(0, 1000),
          recipient: customer.email,
          error: customer.email
            ? null
            : "Recipient email address is not available",
        });
      }
    }
  }

  if (!notifications.length) return false;
  await transaction.orderNotification.createMany({ data: notifications });
  return notifications.some(
    (notification) =>
      notification.channel === OrderNotificationChannel.email &&
      notification.status === OrderNotificationStatus.pending,
  );
}
