"use client";

const cartAnalyticsSessionKey = "ilphotox-cart-session";

export function getCartAnalyticsSessionId(): string | null {
  try {
    const stored = window.localStorage.getItem(cartAnalyticsSessionKey);
    if (stored && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored)) {
      return stored;
    }
    const sessionId = window.crypto.randomUUID();
    window.localStorage.setItem(cartAnalyticsSessionKey, sessionId);
    return sessionId;
  } catch (error) {
    console.error("Could not access the cart analytics session", error);
    return null;
  }
}

export function resetCartAnalyticsSessionId(): void {
  try {
    window.localStorage.removeItem(cartAnalyticsSessionKey);
  } catch (error) {
    console.error("Could not reset the cart analytics session", error);
  }
}

export function recordCartEvent(
  productId: string,
  eventType: "cart_add" | "cart_remove",
): void {
  const cartSessionId = getCartAnalyticsSessionId();
  if (!cartSessionId) return;

  void fetch(`/api/products/${encodeURIComponent(productId)}/engagement`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventType, cartSessionId }),
    keepalive: true,
  }).then((response) => {
    if (!response.ok) {
      console.error("Could not record product cart activity", response.status);
    }
  }).catch((error: unknown) => {
    console.error("Could not record product cart activity", error);
  });
}
