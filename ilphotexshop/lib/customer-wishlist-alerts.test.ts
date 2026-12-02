import assert from "node:assert/strict";
import test from "node:test";
import { getCustomerWishlistAlertTypes } from "./customer-wishlist-alerts";

test("alerts when a wishlist product's price changes in either direction", () => {
  assert.deepEqual(
    getCustomerWishlistAlertTypes({
      previousPrice: 1000,
      currentPrice: 900,
    }),
    ["wishlist_price_changed"],
  );
  assert.deepEqual(
    getCustomerWishlistAlertTypes({
      previousPrice: 900,
      currentPrice: 1000,
    }),
    ["wishlist_price_changed"],
  );
});

test("alerts only when stock changes from unavailable to available", () => {
  assert.deepEqual(
    getCustomerWishlistAlertTypes({
      previousStock: 0,
      currentStock: 4,
    }),
    ["wishlist_back_in_stock"],
  );
  assert.deepEqual(
    getCustomerWishlistAlertTypes({
      previousStock: 4,
      currentStock: 0,
    }),
    [],
  );
  assert.deepEqual(
    getCustomerWishlistAlertTypes({
      previousStock: 4,
      currentStock: 6,
    }),
    [],
  );
});

test("includes both alert types when price and stock change together", () => {
  assert.deepEqual(
    getCustomerWishlistAlertTypes({
      previousPrice: 1000,
      currentPrice: 900,
      previousStock: 0,
      currentStock: 2,
    }),
    ["wishlist_price_changed", "wishlist_back_in_stock"],
  );
});
