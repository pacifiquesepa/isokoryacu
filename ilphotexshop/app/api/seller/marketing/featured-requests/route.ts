import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import {
  createFeaturedProductRequest,
  isFeaturedRequestUniqueViolation,
} from "@/lib/data-access/featured-product-requests";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { featuredProductRequestSchema } from "@/lib/validation/marketing";

export async function POST(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, featuredProductRequestSchema);
    if (!body.success) return body.response;

    const result = await createFeaturedProductRequest(
      merchant.id,
      body.data.productId,
      body.data.reason,
    );
    if (result.type === "not_found") {
      return Response.json({ error: "Product not found in your shop" }, { status: 404 });
    }
    if (result.type === "unavailable") {
      return Response.json({ error: "Only published products can be requested" }, { status: 409 });
    }
    if (result.type === "already_featured") {
      return Response.json({ error: "This product is already featured" }, { status: 409 });
    }
    if (result.type === "pending") {
      return Response.json({ error: "A request for this product is already pending" }, { status: 409 });
    }

    return Response.json(result.request, { status: 201 });
  } catch (error) {
    if (isFeaturedRequestUniqueViolation(error)) {
      return Response.json({ error: "A request for this product is already pending" }, { status: 409 });
    }
    return apiErrorResponse(
      error,
      "Failed to submit featured product request",
      "Featured product request could not be submitted",
    );
  }
}
