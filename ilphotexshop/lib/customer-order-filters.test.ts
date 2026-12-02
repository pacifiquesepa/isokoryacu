import assert from "node:assert/strict";
import test from "node:test";
import { getCustomerOrderWhere } from "@/lib/customer-order-filters";
import {
  listCustomerOrdersQuerySchema,
  listOrdersQuerySchema,
} from "@/lib/validation/orders";

test("customer-only order filters map to payment, fulfillment, and refund relations", () => {
  assert.deepEqual(getCustomerOrderWhere("customer-1", "payment_verification"), {
    customerId: "customer-1",
    paymentProofs: { some: { status: "pending" } },
  });
  assert.deepEqual(getCustomerOrderWhere("customer-1", "ready_for_delivery"), {
    customerId: "customer-1",
    merchantFulfillments: { some: { status: "ready_for_delivery" } },
  });
  assert.deepEqual(getCustomerOrderWhere("customer-1", "returns"), {
    customerId: "customer-1",
    refunds: { some: { requestedById: "customer-1" } },
  });
});

test("special order filters are customer-page-only", () => {
  assert.equal(
    listCustomerOrdersQuerySchema.safeParse({
      status: "payment_verification",
    }).success,
    true,
  );
  assert.equal(
    listCustomerOrdersQuerySchema.safeParse({
      status: "ready_for_delivery",
    }).success,
    true,
  );
  assert.equal(
    listCustomerOrdersQuerySchema.safeParse({ status: "returns" }).success,
    true,
  );
  assert.equal(
    listOrdersQuerySchema.safeParse({ status: "returns" }).success,
    false,
  );
});
