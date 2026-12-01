import {
  confirmCustomerOrderDelivery,
  MerchantFulfillmentConflictError,
} from "@/lib/data-access/merchant-order-fulfillment";
import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkOrderWriteLimit } from "@/lib/rate-limit";
import { orderIdSchema } from "@/lib/validation/orders";
import { dispatchOrderNotificationsSafely } from "@/lib/notifications/order-notification-delivery";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = orderIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const limit = await checkOrderWriteLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "order write");

    const order = await confirmCustomerOrderDelivery(
      customer.id,
      parsedId.data,
    );
    if (!order) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }
    const notificationDelivery = order.changed
      ? await dispatchOrderNotificationsSafely(order.id, "fulfilled")
      : undefined;
    return Response.json(
      { ...order, notificationDelivery },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof MerchantFulfillmentConflictError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    return apiErrorResponse(
      error,
      "Failed to confirm order delivery",
      "Receipt could not be confirmed",
    );
  }
}
