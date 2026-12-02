import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  checkProductListingLimit,
  getClientIp,
} from "@/lib/rate-limit";
import { productIdSchema } from "@/lib/validation/products";
import { getMarketplaceSystemSettings } from "@/lib/data-access/super-admin-settings";

const engagementSchema = z
  .object({
    eventType: z.enum(["cart_add", "cart_remove"]),
    cartSessionId: z.string().uuid(),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const marketplace = await getMarketplaceSystemSettings();
    if (!marketplace.cartEnabled) {
      return Response.json(
        { error: "Shopping cart is currently disabled" },
        { status: 403 },
      );
    }
    const { id } = await context.params;
    const parsedId = productIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const ipAddress = getClientIp(
      request.headers.get("x-real-ip"),
      request.headers.get("x-forwarded-for"),
    );
    const limit = await checkProductListingLimit(`engagement:${ipAddress}`);
    if (!limit.allowed) return rateLimitResponse(limit, "product engagement");

    const body = await parseJsonRequest(request, engagementSchema);
    if (!body.success) return body.response;

    const product = await prisma.product.findUnique({
      where: { id: parsedId.data },
      select: { id: true, ownerId: true, isPublished: true, stockQuantity: true },
    });
    if (!product?.isPublished || !product.ownerId || product.stockQuantity < 1) {
      return Response.json({ error: "Product not found" }, { status: 404 });
    }

    const user = await getAuthenticatedUser();
    await prisma.$transaction(async (transaction) => {
      const event = await transaction.productEngagementEvent.create({
        data: {
          productId: product.id,
          eventType: body.data.eventType,
          cartSessionId: body.data.cartSessionId,
        },
        select: { id: true },
      });
      if (user?.role === "customer") {
        await transaction.$executeRaw(Prisma.sql`
          UPDATE "ProductEngagementEvent"
          SET "userId" = ${user.id}
          WHERE "id" = ${event.id}
        `);
      }
    });
    return Response.json(
      { recorded: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to record product engagement",
      "Product activity could not be recorded",
    );
  }
}
