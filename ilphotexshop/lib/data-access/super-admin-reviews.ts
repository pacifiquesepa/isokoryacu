import "server-only";

import { requireSuperAdminPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { userIdSchema } from "@/lib/validation/users";

export async function getSuperAdminReviewDetail(reviewId: string) {
  await requireSuperAdminPageUser("/super-admin/reviews-disputes/all-reviews");

  const parsedId = userIdSchema.safeParse(reviewId);
  if (!parsedId.success) return null;

  return prisma.productReview.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      product: { select: { id: true, name: true } },
      reviewer: { select: { name: true, email: true } },
    },
  });
}
