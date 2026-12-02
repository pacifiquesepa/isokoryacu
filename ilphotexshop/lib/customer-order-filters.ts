import {
  MerchantFulfillmentStatus,
  OrderPaymentProofStatus,
  OrderStatus,
  Prisma,
} from "@prisma/client";
import type { ListCustomerOrdersQuery } from "@/lib/validation/orders";

export function getCustomerOrderWhere(
  customerId: string,
  status: ListCustomerOrdersQuery["status"],
): Prisma.OrderWhereInput {
  const customerFilter: Prisma.OrderWhereInput = { customerId };
  if (!status) return customerFilter;

  switch (status) {
    case "payment_verification":
      return {
        ...customerFilter,
        paymentProofs: {
          some: { status: OrderPaymentProofStatus.pending },
        },
      };
    case "ready_for_delivery":
      return {
        ...customerFilter,
        merchantFulfillments: {
          some: { status: MerchantFulfillmentStatus.ready_for_delivery },
        },
      };
    case "returns":
      return {
        ...customerFilter,
        refunds: {
          some: { requestedById: customerId },
        },
      };
    case "pending":
      return { ...customerFilter, status: OrderStatus.pending };
    case "confirmed":
      return { ...customerFilter, status: OrderStatus.confirmed };
    case "processing":
      return { ...customerFilter, status: OrderStatus.processing };
    case "shipped":
      return { ...customerFilter, status: OrderStatus.shipped };
    case "delivered":
      return { ...customerFilter, status: OrderStatus.delivered };
    case "fulfilled":
      return { ...customerFilter, status: OrderStatus.fulfilled };
    case "cancelled":
      return {
        ...customerFilter,
        status: OrderStatus.cancelled,
      };
  }
}
