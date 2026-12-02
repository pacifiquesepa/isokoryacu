import type {
  CustomerCartData,
  CustomerCartEntryInput,
  CustomerCartSnapshot,
} from "@/lib/customer-cart-types";

function isCartEntry(value: unknown): value is CustomerCartEntryInput {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.productId === "string" &&
    entry.productId.trim().length > 0 &&
    entry.productId.trim().length <= 100 &&
    typeof entry.quantity === "number" &&
    Number.isInteger(entry.quantity) &&
    entry.quantity > 0
  );
}

export function parseStoredCartEntries(raw: string | null) {
  if (raw === null) return { entries: [] as CustomerCartEntryInput[], adjusted: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { entries: [] as CustomerCartEntryInput[], adjusted: true };
  }
  if (!Array.isArray(parsed)) {
    return { entries: [] as CustomerCartEntryInput[], adjusted: true };
  }

  const entries = new Map<string, number>();
  let adjusted = false;
  for (const value of parsed) {
    if (!isCartEntry(value)) {
      adjusted = true;
      continue;
    }
    const productId = value.productId.trim();
    const quantity = Math.min(value.quantity, 100);
    if (
      productId !== value.productId ||
      quantity !== value.quantity ||
      entries.has(productId)
    ) {
      adjusted = true;
    }
    entries.set(
      productId,
      Math.min(100, (entries.get(productId) ?? 0) + quantity),
    );
  }

  return {
    entries: [...entries].map(([productId, quantity]) => ({ productId, quantity })),
    adjusted,
  };
}

function mergeEntries(
  persisted: CustomerCartEntryInput[],
  guest: CustomerCartEntryInput[],
) {
  const entries = new Map<string, number>();
  for (const entry of [...persisted, ...guest]) {
    entries.set(
      entry.productId,
      Math.min(100, Math.max(entries.get(entry.productId) ?? 0, entry.quantity)),
    );
  }
  return [...entries].map(([productId, quantity]) => ({ productId, quantity }));
}

function areCartEntriesEqual(
  first: CustomerCartEntryInput[],
  second: CustomerCartEntryInput[],
) {
  if (first.length !== second.length) return false;
  const firstById = new Map(
    first.map(({ productId, quantity }) => [productId, quantity]),
  );
  return second.every(
    ({ productId, quantity }) => firstById.get(productId) === quantity,
  );
}

export function areCustomerCartSnapshotsEqual(
  first: CustomerCartSnapshot,
  second: CustomerCartSnapshot,
) {
  return (
    areCartEntriesEqual(first.items, second.items) &&
    areCartEntriesEqual(first.savedForLater, second.savedForLater)
  );
}

export function mergeCustomerCartSnapshots(
  persisted: CustomerCartSnapshot,
  guest: CustomerCartSnapshot,
): CustomerCartSnapshot {
  const items = mergeEntries(persisted.items, guest.items);
  const activeIds = new Set(items.map((entry) => entry.productId));
  return {
    items,
    savedForLater: mergeEntries(
      persisted.savedForLater,
      guest.savedForLater,
    ).filter((entry) => !activeIds.has(entry.productId)),
  };
}

async function readCartResponse(response: Response): Promise<CustomerCartData> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The cart service returned an invalid response.");
  }
  if (!response.ok) {
    const error =
      payload && typeof payload === "object" && "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : "The cart could not be updated.";
    throw new Error(error);
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    !("items" in payload) ||
    !Array.isArray(payload.items) ||
    !("savedForLater" in payload) ||
    !Array.isArray(payload.savedForLater)
  ) {
    throw new Error("The cart service returned an invalid response.");
  }
  return payload as CustomerCartData;
}

export async function fetchCustomerCart() {
  return readCartResponse(
    await fetch("/api/account/cart", { cache: "no-store" }),
  );
}

export async function saveCustomerCart(snapshot: CustomerCartSnapshot) {
  return readCartResponse(
    await fetch("/api/account/cart", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(snapshot),
    }),
  );
}

export async function clearCustomerCart() {
  const response = await fetch("/api/account/cart?list=cart", {
    method: "DELETE",
  });
  if (!response.ok) {
    let message = "The cart could not be cleared.";
    try {
      const payload: unknown = await response.json();
      if (
        payload &&
        typeof payload === "object" &&
        "error" in payload &&
        typeof payload.error === "string"
      ) {
        message = payload.error;
      }
    } catch {
      throw new Error("The cart service returned an invalid response.");
    }
    throw new Error(message);
  }
}
