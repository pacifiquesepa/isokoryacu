import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return new Response("Invalid review", { status: 400 });
    const user = await getAuthenticatedUser();
    if (!user) return new Response("Authentication required", { status: 401 });
    const review = await prisma.productReview.findFirst({
      where: { id: parsedId.data, reviewerId: user.id },
      select: { imageData: true, imageMime: true },
    });
    if (!review?.imageData || !review.imageMime) {
      return new Response("Review photo not found", { status: 404 });
    }
    return new Response(review.imageData, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": review.imageMime,
      },
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load review photo", "Review photo could not be loaded");
  }
}
