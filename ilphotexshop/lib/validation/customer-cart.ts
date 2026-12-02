import { z } from "zod";
import { productIdSchema } from "@/lib/validation/products";

const customerCartEntrySchema = z
  .object({
    productId: productIdSchema,
    quantity: z.number().int().min(1).max(100),
  })
  .strict();

const cartEntriesSchema = z
  .array(customerCartEntrySchema)
  .max(100)
  .refine(
    (entries) =>
      new Set(entries.map((entry) => entry.productId)).size === entries.length,
    "Each product may only appear once",
  );

export const customerCartSnapshotSchema = z
  .object({
    items: cartEntriesSchema,
    savedForLater: cartEntriesSchema,
  })
  .strict()
  .superRefine(({ items, savedForLater }, context) => {
    const activeIds = new Set(items.map((entry) => entry.productId));
    if (savedForLater.some((entry) => activeIds.has(entry.productId))) {
      context.addIssue({
        code: "custom",
        message: "A product cannot be active and saved for later at the same time",
        path: ["savedForLater"],
      });
    }
  });
