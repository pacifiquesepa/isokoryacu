import assert from "node:assert/strict";
import test from "node:test";
import {
  OrderPaymentMode,
  OrderPaymentProofStatus,
} from "@prisma/client";
import { getMerchantOrderPaymentStatus } from "./merchant-order-payment";

test("reports verified receipt payments and collected cash as verified", () => {
  assert.equal(
    getMerchantOrderPaymentStatus({
      paymentMode: OrderPaymentMode.receipt,
      cashCollectedAt: null,
      proofStatuses: [OrderPaymentProofStatus.approved],
    }),
    "verified",
  );
  assert.equal(
    getMerchantOrderPaymentStatus({
      paymentMode: OrderPaymentMode.cash_on_delivery,
      cashCollectedAt: new Date(),
      proofStatuses: [],
    }),
    "verified",
  );
});

test("distinguishes pending, rejected, cash due, and unpaid orders", () => {
  const base = {
    paymentMode: OrderPaymentMode.receipt,
    cashCollectedAt: null,
  };
  assert.equal(
    getMerchantOrderPaymentStatus({
      ...base,
      proofStatuses: [OrderPaymentProofStatus.pending],
    }),
    "pending_review",
  );
  assert.equal(
    getMerchantOrderPaymentStatus({
      ...base,
      proofStatuses: [OrderPaymentProofStatus.rejected],
    }),
    "rejected",
  );
  assert.equal(
    getMerchantOrderPaymentStatus({
      ...base,
      paymentMode: OrderPaymentMode.cash_on_delivery,
      proofStatuses: [],
    }),
    "cash_due",
  );
  assert.equal(
    getMerchantOrderPaymentStatus({
      ...base,
      proofStatuses: [],
    }),
    "unpaid",
  );
});
