import { z } from "zod";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { prisma } from "@/lib/prisma";
import {
  createAuditChanges,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";
import { productIdSchema } from "@/lib/validation/products";

const discountSchema = z.object({
  salePrice: z.number().int().min(1).max(100000000).nullable(),
}).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const merchant = await requireMerchantWorkspaceUser("products.manage");
    const { id } = await context.params;
    const parsedId = productIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid product ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, discountSchema);
    if (!body.success) return body.response;
    const result = await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findFirst({
        where: { id: parsedId.data, ownerId: merchant.id },
        select: {
          id: true,
          name: true,
          price: true,
          previousPrice: true,
          minimumPrice: true,
          maximumPrice: true,
        },
      });
      if (!product) return { type: "missing" as const };
      if (product.minimumPrice !== null || product.maximumPrice !== null) {
        return { type: "quote-only" as const };
      }
      const regularPrice = product.previousPrice ?? product.price;
      if (body.data.salePrice !== null && body.data.salePrice >= regularPrice) {
        return { type: "invalid" as const };
      }
      const updated = await transaction.product.update({
        where: { id: product.id },
        data: body.data.salePrice === null
          ? { price: product.previousPrice ?? product.price, previousPrice: null }
          : { previousPrice: product.previousPrice ?? product.price, price: body.data.salePrice },
      });
      if (
        updated.price !== product.price ||
        updated.previousPrice !== product.previousPrice
      ) {
        await recordMerchantActivityAudit(transaction, {
          merchantId: merchant.id,
          actorId: merchant.actorId ?? merchant.id,
          entityType: "product",
          entityId: product.id,
          entityLabel: product.name,
          action: "discount_updated",
          details: {
            changedFields: ["price", "previousPrice"],
            changes: createAuditChanges(
              product,
              updated,
              ["price", "previousPrice"],
            ),
          },
        });
      }
      return { type: "updated" as const, updated };
    });
    if (result.type === "missing") {
      return Response.json({ error: "Product not found" }, { status: 404 });
    }
    if (result.type === "invalid") {
      return Response.json(
        { error: "Sale price must be lower than the regular price" },
        { status: 400 },
      );
    }
    if (result.type === "quote-only") {
      return Response.json(
        { error: "Quote-only products cannot have discounts" },
        { status: 409 },
      );
    }
    return Response.json({
      id: result.updated.id,
      regularPrice: result.updated.previousPrice ?? result.updated.price,
      salePrice: result.updated.previousPrice ? result.updated.price : null,
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update merchant discount", "Discount could not be updated");
  }
}
