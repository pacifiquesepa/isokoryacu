import assert from "node:assert/strict";
import test from "node:test";
import { createOrderSchema } from "./orders";

const validOrder = {
  items: [{ productId: "product-1", quantity: 1 }],
  deliveryName: "Test Customer",
  deliveryPhone: "+250788123456",
  deliveryAddress: "Kigali, Rwanda",
  fulfillmentMethod: "delivery",
  paymentMode: "receipt",
  deliveryZone: "kigali",
  notifyByEmail: false,
  notifyByWhatsapp: false,
  notificationLanguage: "en",
};

test("accepts an optional UUID cart session for order attribution", () => {
  assert.equal(
    createOrderSchema.safeParse({
      ...validOrder,
      cartSessionId: "2f1e7a70-e809-4cd7-98e9-6fc54874307b",
    }).success,
    true,
  );
  assert.equal(createOrderSchema.safeParse(validOrder).success, true);
});

test("rejects malformed cart session IDs", () => {
  assert.equal(
    createOrderSchema.safeParse({
      ...validOrder,
      cartSessionId: "not-a-session-id",
    }).success,
    false,
  );
});
