import assert from "node:assert/strict";
import test from "node:test";
import { orderNotificationQueueMessageSchema } from "./order-notification-queue-message";

test("accepts only the email and healthcheck queue message shapes", () => {
  assert.equal(
    orderNotificationQueueMessageSchema.safeParse({
      type: "order-email",
      notificationId: "notification-1",
    }).success,
    true,
  );
  assert.equal(
    orderNotificationQueueMessageSchema.safeParse({
      type: "healthcheck",
      checkId: "2f1e7a70-e809-4cd7-98e9-6fc54874307b",
    }).success,
    true,
  );
  assert.equal(
    orderNotificationQueueMessageSchema.safeParse({
      type: "healthcheck",
      notificationId: "notification-1",
    }).success,
    false,
  );
});
