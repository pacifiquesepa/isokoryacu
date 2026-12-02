import { revalidatePath } from "next/cache";
import { requireUserRole } from "@/lib/authorization";
import {
  FeaturedProductRequestNotFoundError,
  FeaturedProductRequestNotPendingError,
  FeaturedProductRequestProductUnavailableError,
  reviewFeaturedProductRequest,
} from "@/lib/data-access/featured-product-requests";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkProductMutationLimit } from "@/lib/rate-limit";
import { featuredProductRequestReviewSchema } from "@/lib/validation/marketing";
import { productIdSchema } from "@/lib/validation/products";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireUserRole("super_admin");
    const { id } = await params;
    const parsedId = productIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid request ID" }, { status: 400 });
    }
    const limit = await checkProductMutationLimit(admin.id);
    if (!limit.allowed) return rateLimitResponse(limit, "featured request review");

    const body = await parseJsonRequest(request, featuredProductRequestReviewSchema);
    if (!body.success) return body.response;

    const reviewed = await reviewFeaturedProductRequest(
      parsedId.data,
      admin.id,
      body.data.status,
      body.data.reviewNote,
    );
    revalidatePath("/merchant/promotions");
    revalidatePath("/super-admin/products/featured-products");
    revalidatePath("/");
    return Response.json(reviewed, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof FeaturedProductRequestNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof FeaturedProductRequestNotPendingError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof FeaturedProductRequestProductUnavailableError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    return apiErrorResponse(
      error,
      "Failed to review featured product request",
      "Featured product request could not be reviewed",
    );
  }
}
