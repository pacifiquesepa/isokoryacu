import { z } from "zod";

export const customerProductReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
  photoDataUrl: z
    .string()
    .max(5_000_000)
    .regex(/^data:image\/(jpeg|png|webp);base64,/)
    .optional(),
}).strict();

export type CustomerProductReviewInput = z.infer<
  typeof customerProductReviewSchema
>;
