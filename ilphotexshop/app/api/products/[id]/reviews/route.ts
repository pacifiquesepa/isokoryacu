import { requireUserRole } from "@/lib/authorization";
import { saveCustomerProductReview, CustomerReviewPurchaseRequiredError } from "@/lib/data-access/customer-product-reviews";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkOrderWriteLimit } from "@/lib/rate-limit";
import { customerProductReviewSchema } from "@/lib/validation/product-reviews";
import { productIdSchema } from "@/lib/validation/products";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = productIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const parsedBody = await parseJsonRequest(
      request,
      customerProductReviewSchema,
    );
    if (!parsedBody.success) return parsedBody.response;

    const limit = await checkOrderWriteLimit(customer.id);
    if (!limit.allowed) return rateLimitResponse(limit, "product review");

    const review = await saveCustomerProductReview(
      customer.id,
      parsedId.data,
      parsedBody.data,
    );
    if (!review) {
      return Response.json({ error: "Product not found" }, { status: 404 });
    }
    return Response.json(
      { review },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof CustomerReviewPurchaseRequiredError) {
      return Response.json(
        { error: "A delivered purchase is required before reviewing this product" },
        { status: 403 },
      );
    }
    return apiErrorResponse(
      error,
      "Failed to save customer product review",
      "The review could not be saved",
    );
  }
}
