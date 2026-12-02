export type CustomerRefundPolicyError = {
  message: string;
  status: 400 | 409;
};

export function getCustomerRefundPolicyError({
  amount,
  orderTotal,
  refundedAmount,
  currencyMatches,
  hasActiveRequest,
}: {
  amount: number;
  orderTotal: number;
  refundedAmount: number;
  currencyMatches: boolean;
  hasActiveRequest: boolean;
}): CustomerRefundPolicyError | null {
  if (!currencyMatches) {
    return { message: "Refund currency must match the order.", status: 400 };
  }
  if (hasActiveRequest) {
    return {
      message: "An active return or refund request already exists for this order.",
      status: 409,
    };
  }
  if (amount > Math.max(0, orderTotal - refundedAmount)) {
    return {
      message: "Refund amount cannot exceed the remaining refundable order total.",
      status: 400,
    };
  }
  return null;
}
