import assert from "node:assert/strict";
import test from "node:test";
import { getCustomerRefundPolicyError } from "@/lib/customer-refund-policy";

const validRequest = {
  amount: 4_000,
  orderTotal: 10_000,
  refundedAmount: 2_000,
  currencyMatches: true,
  hasActiveRequest: false,
};

test("refund requests cannot overlap an open request", () => {
  assert.deepEqual(
    getCustomerRefundPolicyError({
      ...validRequest,
      hasActiveRequest: true,
    }),
    {
      message: "An active return or refund request already exists for this order.",
      status: 409,
    },
  );
});

test("previous refunds reduce the refundable balance", () => {
  assert.deepEqual(
    getCustomerRefundPolicyError({
      ...validRequest,
      amount: 8_001,
    }),
    {
      message: "Refund amount cannot exceed the remaining refundable order total.",
      status: 400,
    },
  );
  assert.equal(getCustomerRefundPolicyError(validRequest), null);
});

test("refund currency must match the order", () => {
  assert.deepEqual(
    getCustomerRefundPolicyError({
      ...validRequest,
      currencyMatches: false,
    }),
    { message: "Refund currency must match the order.", status: 400 },
  );
});
