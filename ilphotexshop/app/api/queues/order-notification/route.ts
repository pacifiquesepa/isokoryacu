import { handleCallback } from "@vercel/queue";
import { processOrderEmailNotification } from "@/lib/notifications/process-order-email";
import { orderNotificationQueueMessageSchema } from "@/lib/notifications/order-notification-queue-message";
import { redis, redisKeys } from "@/lib/redis";

export const maxDuration = 30;

export const POST = handleCallback<unknown>(
  async (message, metadata) => {
    const parsedMessage = orderNotificationQueueMessageSchema.safeParse(message);
    if (!parsedMessage.success) {
      console.error("Discarding an invalid order-email queue message");
      return;
    }
    if (parsedMessage.data.type === "healthcheck") {
      if (!redis) throw new Error("Redis is required to record the queue healthcheck");
      await redis.set(
        redisKeys.orderNotificationQueueHealthcheck(parsedMessage.data.checkId),
        new Date().toISOString(),
        { ex: 600 },
      );
      return;
    }

    const result = await processOrderEmailNotification(
      parsedMessage.data.notificationId,
      metadata.deliveryCount,
    );
    if (result === "busy" || result === "retry") {
      throw new Error("Order email needs another delivery attempt");
    }
  },
  {
    retry: (_error, metadata) => ({
      afterSeconds: Math.min(300, 2 ** metadata.deliveryCount * 5),
    }),
  },
);
