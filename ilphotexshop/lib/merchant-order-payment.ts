import {
  OrderPaymentMode,
  OrderPaymentProofStatus,
} from "@prisma/client";

export type MerchantOrderPaymentStatus =
  | "verified"
  | "pending_review"
  | "rejected"
  | "cash_due"
  | "unpaid";

export function getMerchantOrderPaymentStatus(input: {
  paymentMode: OrderPaymentMode | null;
  cashCollectedAt: Date | null;
  proofStatuses: OrderPaymentProofStatus[];
}): MerchantOrderPaymentStatus {
  if (
    input.cashCollectedAt ||
    input.proofStatuses.includes(OrderPaymentProofStatus.approved)
  ) {
    return "verified";
  }
  if (input.proofStatuses.includes(OrderPaymentProofStatus.pending)) {
    return "pending_review";
  }
  if (input.proofStatuses.includes(OrderPaymentProofStatus.rejected)) {
    return "rejected";
  }
  return input.paymentMode === OrderPaymentMode.cash_on_delivery
    ? "cash_due"
    : "unpaid";
}
