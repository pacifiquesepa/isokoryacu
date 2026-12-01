import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/authorization";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkProductListingLimit, getClientIp } from "@/lib/rate-limit";
import { productIdSchema } from "@/lib/validation/products";

async function recordWishlistEvent(
  productId: string,
  eventType: "wishlist_add" | "wishlist_remove",
) {
  try {
    await prisma.productEngagementEvent.create({
      data: { productId, eventType },
    });
  } catch (error) {
    console.error("Could not record product wishlist activity", error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsedId = productIdSchema.safeParse(id);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid product ID" }, { status: 400 });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return Response.json({ error: "Authentication required" }, { status: 401 });
  }
  const ipAddress = getClientIp(
    request.headers.get("x-real-ip"),
    request.headers.get("x-forwarded-for"),
  );
  const limit = await checkProductListingLimit(`wishlist:${ipAddress}`);
  if (!limit.allowed) return rateLimitResponse(limit, "wishlist update");
  const product = await prisma.product.findUnique({
    where: { id: parsedId.data },
    select: { id: true, isPublished: true, ownerId: true },
  });
  if (!product?.isPublished) {
    return Response.json({ error: "Product not found" }, { status: 404 });
  }
  const existing = await prisma.productFavorite.findUnique({
    where: { productId_userId: { productId: product.id, userId: user.id } },
  });
  if (existing) {
    await prisma.productFavorite.delete({
      where: { id: existing.id },
    });
    if (user.role === "customer" && product.ownerId) {
      await recordWishlistEvent(product.id, "wishlist_remove");
    }
    return Response.json({ favorite: false }, { headers: { "Cache-Control": "no-store" } });
  }
  await prisma.productFavorite.create({
    data: { productId: product.id, userId: user.id },
  });
  if (user.role === "customer" && product.ownerId) {
    await recordWishlistEvent(product.id, "wishlist_add");
  }
  return Response.json({ favorite: true }, { headers: { "Cache-Control": "no-store" } });
}
