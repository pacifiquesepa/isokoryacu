import assert from "node:assert/strict";
import test from "node:test";
import {
  areCustomerCartSnapshotsEqual,
  mergeCustomerCartSnapshots,
  parseStoredCartEntries,
} from "@/lib/customer-cart-client";

test("stored cart entries reject malformed data and cap quantities", () => {
  const parsed = parseStoredCartEntries(
    JSON.stringify([
      { productId: "camera", quantity: 120 },
      { productId: "camera", quantity: 5 },
      { productId: "invalid", quantity: 0 },
    ]),
  );

  assert.deepEqual(parsed.entries, [{ productId: "camera", quantity: 100 }]);
  assert.equal(parsed.adjusted, true);
});

test("guest cart merges into account cart and active items win over saved items", () => {
  const merged = mergeCustomerCartSnapshots(
    {
      items: [{ productId: "camera", quantity: 4 }],
      savedForLater: [{ productId: "lens", quantity: 1 }],
    },
    {
      items: [{ productId: "camera", quantity: 3 }],
      savedForLater: [
        { productId: "camera", quantity: 2 },
        { productId: "tripod", quantity: 1 },
      ],
    },
  );

  assert.deepEqual(merged, {
    items: [{ productId: "camera", quantity: 4 }],
    savedForLater: [
      { productId: "lens", quantity: 1 },
      { productId: "tripod", quantity: 1 },
    ],
  });
});

test("cart snapshot equality ignores entry order but detects quantity changes", () => {
  const first = {
    items: [
      { productId: "camera", quantity: 2 },
      { productId: "lens", quantity: 1 },
    ],
    savedForLater: [],
  };
  const reordered = {
    items: [
      { productId: "lens", quantity: 1 },
      { productId: "camera", quantity: 2 },
    ],
    savedForLater: [],
  };

  assert.equal(areCustomerCartSnapshotsEqual(first, reordered), true);
  assert.equal(
    areCustomerCartSnapshotsEqual(first, {
      ...reordered,
      items: reordered.items.map((item) =>
        item.productId === "camera" ? { ...item, quantity: 3 } : item,
      ),
    }),
    false,
  );
});
