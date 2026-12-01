import {
  MerchantFulfillmentStatus,
  OrderStatus,
} from "@prisma/client";

export function getAggregatedOrderStatus(
  currentOrderStatus: OrderStatus,
  changedFulfillmentStatus: MerchantFulfillmentStatus,
  fulfillmentStatuses: MerchantFulfillmentStatus[],
  allItemsHaveSellers: boolean,
): OrderStatus | null {
  const activeStatuses = fulfillmentStatuses.filter(
    (status) => status !== MerchantFulfillmentStatus.cancelled,
  );
  if (changedFulfillmentStatus === MerchantFulfillmentStatus.cancelled) {
    return currentOrderStatus === OrderStatus.pending &&
      allItemsHaveSellers &&
      activeStatuses.length === 0 &&
      fulfillmentStatuses.every(
        (status) => status === MerchantFulfillmentStatus.cancelled,
      )
      ? OrderStatus.cancelled
      : null;
  }
  if (
    changedFulfillmentStatus === MerchantFulfillmentStatus.confirmed &&
    currentOrderStatus === OrderStatus.pending
  ) {
    return OrderStatus.confirmed;
  }
  if (
    changedFulfillmentStatus === MerchantFulfillmentStatus.processing &&
    currentOrderStatus === OrderStatus.confirmed
  ) {
    return OrderStatus.processing;
  }
  if (
    changedFulfillmentStatus === MerchantFulfillmentStatus.shipped &&
    currentOrderStatus === OrderStatus.processing &&
    allItemsHaveSellers &&
    activeStatuses.every(
      (status) =>
        status === MerchantFulfillmentStatus.shipped ||
        status === MerchantFulfillmentStatus.delivered,
    )
  ) {
    return OrderStatus.shipped;
  }
  if (
    changedFulfillmentStatus === MerchantFulfillmentStatus.delivered &&
    currentOrderStatus === OrderStatus.shipped &&
    allItemsHaveSellers &&
    activeStatuses.every(
      (status) => status === MerchantFulfillmentStatus.delivered,
    )
  ) {
    return OrderStatus.delivered;
  }
  return null;
}
