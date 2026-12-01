import { z } from "zod";

export const orderNotificationQueueMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("order-email"),
    notificationId: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("healthcheck"),
    checkId: z.string().uuid(),
  }),
]);

export type OrderNotificationQueueMessage = z.infer<
  typeof orderNotificationQueueMessageSchema
>;
