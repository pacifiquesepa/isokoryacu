import {
  MerchantFulfillmentConflictError,
  MerchantFulfillmentPaymentConflictError,
  updateMerchantOrderFulfillment,
} from "@/lib/data-access/merchant-order-fulfillment";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { orderIdSchema, merchantFulfillmentSchema } from "@/lib/validation/orders";
import {
  dispatchCustomerWishlistAlertEmailsSafely,
  dispatchOrderNotificationsSafely,
} from "@/lib/notifications/order-notification-delivery";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const seller = await requireMerchantWorkspaceUser("orders.manage");
    const { id } = await context.params;
    const parsedId = orderIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid order ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, merchantFulfillmentSchema);
    if (!body.success) return body.response;

    const result = await updateMerchantOrderFulfillment(
      seller.id,
      parsedId.data,
      seller.actorId,
      body.data,
    );
    if (!result) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }
    const notificationDelivery = result.orderStatusChanged
      ? await dispatchOrderNotificationsSafely(
          parsedId.data,
          result.orderStatus,
        )
      : undefined;
    if (body.data.status === "cancelled") {
      await dispatchCustomerWishlistAlertEmailsSafely();
    }
    return Response.json(
      { ...result, notificationDelivery },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (
      error instanceof MerchantFulfillmentPaymentConflictError ||
      error instanceof MerchantFulfillmentConflictError
    ) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    return apiErrorResponse(
      error,
      "Failed to update merchant order status",
      "Order status could not be updated",
    );
  }
}
