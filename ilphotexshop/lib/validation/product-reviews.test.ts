import assert from "node:assert/strict";
import test from "node:test";
import { customerProductReviewSchema } from "./product-reviews";

test("customer product reviews accept a rating and optional comment", () => {
  assert.equal(customerProductReviewSchema.safeParse({ rating: 5 }).success, true);
  assert.equal(
    customerProductReviewSchema.safeParse({
      rating: 4,
      comment: "  Good quality  ",
    }).success,
    true,
  );
});

test("customer product reviews reject invalid ratings, long comments, and extra fields", () => {
  assert.equal(customerProductReviewSchema.safeParse({ rating: 0 }).success, false);
  assert.equal(customerProductReviewSchema.safeParse({ rating: 6 }).success, false);
  assert.equal(
    customerProductReviewSchema.safeParse({
      rating: 5,
      comment: "x".repeat(2001),
    }).success,
    false,
  );
  assert.equal(
    customerProductReviewSchema.safeParse({
      rating: 5,
      orderId: "forged-order",
    }).success,
    false,
  );
});
