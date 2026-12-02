import { requireUserRole } from "@/lib/authorization";
import {
  clearCustomerCart,
  getCustomerCart,
  replaceCustomerCart,
} from "@/lib/data-access/customer-cart";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import {
  checkCustomerCartWriteLimit,
  checkOrderReadLimit,
} from "@/lib/rate-limit";
import { customerCartSnapshotSchema } from "@/lib/validation/customer-cart";

export async function GET() {
  try {
    const customer = await requireUserRole("customer");
    const limit = await checkOrderReadLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "customer cart read");

    return Response.json(await getCustomerCart(customer.id), {
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Remaining": String(limit.remaining),
      },
    });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to load customer cart",
      "The cart is temporarily unavailable",
    );
  }
}

export async function PUT(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const limit = await checkCustomerCartWriteLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "customer cart write");
    const body = await parseJsonRequest(request, customerCartSnapshotSchema);
    if (!body.success) return body.response;

    return Response.json(
      await replaceCustomerCart(customer.id, body.data),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to update customer cart",
      "The cart could not be updated",
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const limit = await checkCustomerCartWriteLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "customer cart write");
    if (new URL(request.url).searchParams.get("list") !== "cart") {
      return Response.json({ error: "Invalid cart list" }, { status: 400 });
    }

    await clearCustomerCart(customer.id);
    return Response.json({ success: true }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to clear customer cart",
      "The cart could not be cleared",
    );
  }
}
