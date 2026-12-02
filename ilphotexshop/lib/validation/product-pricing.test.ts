import assert from "node:assert/strict";
import test from "node:test";
import { createProductSchema } from "./products";

const fixedProduct = {
  sku: null,
  brand: null,
  subcategoryId: null,
  name: "Sample product",
  nameRw: null,
  nameFr: null,
  description: null,
  warranty: null,
  specifications: [],
  returnPolicy: null,
  category: "electronics",
  price: 10000,
  previousPrice: null,
  image: "https://images.unsplash.com/photo-1505740420928",
  location: "Kigali",
  stockQuantity: 2,
  lowStockThreshold: null,
};

test("accepts a fixed-price product without a range", () => {
  const result = createProductSchema.safeParse(fixedProduct);
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.condition, "new");
});

test("accepts used products with delivery information", () => {
  assert.equal(
    createProductSchema.safeParse({
      ...fixedProduct,
      condition: "used",
      deliveryInformation: "Pickup available in Kigali.",
    }).success,
    true,
  );
});

test("accepts quote-only products with a valid complete range and base price", () => {
  assert.equal(
    createProductSchema.safeParse({
      ...fixedProduct,
      minimumPrice: 10000,
      maximumPrice: 15000,
    }).success,
    true,
  );
});

test("rejects incomplete or reversed quote ranges", () => {
  assert.equal(
    createProductSchema.safeParse({
      ...fixedProduct,
      minimumPrice: 10000,
    }).success,
    false,
  );
  assert.equal(
    createProductSchema.safeParse({
      ...fixedProduct,
      price: 15000,
      minimumPrice: 15000,
      maximumPrice: 10000,
    }).success,
    false,
  );
});

test("rejects discounts and mismatched base prices for quote-only products", () => {
  assert.equal(
    createProductSchema.safeParse({
      ...fixedProduct,
      previousPrice: 12000,
      minimumPrice: 10000,
      maximumPrice: 15000,
    }).success,
    false,
  );
  assert.equal(
    createProductSchema.safeParse({
      ...fixedProduct,
      price: 11000,
      minimumPrice: 10000,
      maximumPrice: 15000,
    }).success,
    false,
  );
});
