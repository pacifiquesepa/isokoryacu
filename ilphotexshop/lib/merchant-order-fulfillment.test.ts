import assert from "node:assert/strict";
import test from "node:test";
import {
  MerchantFulfillmentStatus as Fulfillment,
  OrderStatus,
} from "@prisma/client";
import { getAggregatedOrderStatus } from "./merchant-order-fulfillment";
import { merchantFulfillmentSchema } from "./validation/orders";

test("keeps the overall order in processing until every shop has shipped", () => {
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.processing,
      Fulfillment.shipped,
      [Fulfillment.shipped, Fulfillment.ready_for_delivery],
      true,
    ),
    null,
  );
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.processing,
      Fulfillment.shipped,
      [Fulfillment.shipped, Fulfillment.shipped],
      true,
    ),
    OrderStatus.shipped,
  );
});

test("marks an order delivered only after all seller fulfillments are delivered", () => {
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.shipped,
      Fulfillment.delivered,
      [Fulfillment.delivered, Fulfillment.shipped],
      true,
    ),
    null,
  );
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.shipped,
      Fulfillment.delivered,
      [Fulfillment.delivered, Fulfillment.delivered],
      true,
    ),
    OrderStatus.delivered,
  );
});

test("does not aggregate delivery when an order contains centrally fulfilled items", () => {
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.shipped,
      Fulfillment.delivered,
      [Fulfillment.delivered],
      false,
    ),
    null,
  );
});

test("cancels the whole order only after every shop has cancelled its items", () => {
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.pending,
      Fulfillment.cancelled,
      [Fulfillment.cancelled, Fulfillment.pending],
      true,
    ),
    null,
  );
  assert.equal(
    getAggregatedOrderStatus(
      OrderStatus.pending,
      Fulfillment.cancelled,
      [Fulfillment.cancelled, Fulfillment.cancelled],
      true,
    ),
    OrderStatus.cancelled,
  );
});

test("requires carrier and tracking details when a merchant marks items shipped", () => {
  assert.equal(
    merchantFulfillmentSchema.safeParse({
      status: Fulfillment.shipped,
      carrier: "Courier",
      trackingNumber: "TRACK-123",
    }).success,
    true,
  );
  assert.equal(
    merchantFulfillmentSchema.safeParse({
      status: Fulfillment.shipped,
      carrier: "Courier",
    }).success,
    false,
  );
  assert.equal(
    merchantFulfillmentSchema.safeParse({
      status: Fulfillment.processing,
      carrier: "Courier",
      trackingNumber: "TRACK-123",
    }).success,
    false,
  );
});
