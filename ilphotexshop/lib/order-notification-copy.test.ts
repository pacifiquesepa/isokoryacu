import assert from "node:assert/strict";
import test from "node:test";
import { getOrderNotificationCopy } from "./order-notification-copy";

test("keeps customer copy while directing merchant updates to the dashboard", () => {
  assert.equal(
    getOrderNotificationCopy("placed", "en", "12345678").body,
    "Order #12345678 is received. View the details in your account.",
  );
  assert.equal(
    getOrderNotificationCopy("shipped", "fr", "12345678", "merchant").body,
    "La commande n° 12345678 est expédiée. Consultez les détails dans votre tableau de bord marchand.",
  );
  assert.equal(
    getOrderNotificationCopy("delivered", "rw", "12345678", "merchant").body,
    "Order #12345678 yagejejwe. Reba amakuru yose muri dashibodi yawe ya merchant.",
  );
});
