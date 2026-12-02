"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { Heart, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { useToast } from "@/components/shared/toast-provider";
import {
  areCustomerCartSnapshotsEqual,
  saveCustomerCart,
} from "@/lib/customer-cart-client";
import type {
  CustomerCartItem,
  CustomerCartSnapshot,
} from "@/lib/customer-cart-types";

type CartMode = "cart" | "saved";

export default function CustomerCartManager({
  initialItems,
  initialSavedForLater,
  mode,
}: {
  initialItems: CustomerCartItem[];
  initialSavedForLater: CustomerCartItem[];
  mode: CartMode;
}) {
  const router = useRouter();
  const notify = useToast();
  const [items, setItems] = useState(initialItems);
  const [savedForLater, setSavedForLater] = useState(initialSavedForLater);
  const [syncError, setSyncError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);
  const pendingAction = useRef(false);
  const initialRender = useRef(true);
  const writeTimer = useRef<number | null>(null);
  const visibleItems = mode === "cart" ? items : savedForLater;
  const subtotal =
    mode === "cart"
      ? items.reduce(
          (total, item) => total + item.product.price * item.quantity,
          0,
        )
      : 0;

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    const snapshot: CustomerCartSnapshot = {
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      savedForLater: savedForLater.map(({ productId, quantity }) => ({
        productId,
        quantity,
      })),
    };
    const currentRevision = ++revision.current;
    let active = true;
    const timer = window.setTimeout(() => {
      writeTimer.current = null;
      const request = queueSnapshot(snapshot);
      void request.then(
        (result) => {
          if (!active || currentRevision !== revision.current) return;
          const canonicalSnapshot = {
            items: result.items.map(({ productId, quantity }) => ({
              productId,
              quantity,
            })),
            savedForLater: result.savedForLater.map(
              ({ productId, quantity }) => ({ productId, quantity }),
            ),
          };
          if (!areCustomerCartSnapshotsEqual(canonicalSnapshot, snapshot)) {
            setItems(result.items);
            setSavedForLater(result.savedForLater);
          }
          setSyncError(false);
          if (result.removedProductIds?.length) {
            notify("Some products are no longer available and were removed.", "error");
          } else if (pendingAction.current) {
            notify("Cart updated.", "success");
          }
          pendingAction.current = false;
        },
        (error: unknown) => {
          console.error("Could not save the customer cart", error);
          if (!active || currentRevision !== revision.current) return;
          notify(
            error instanceof Error ? error.message : "The cart could not be saved.",
            "error",
          );
          setSyncError(true);
          pendingAction.current = false;
        },
      );
    }, 250);
    writeTimer.current = timer;
    return () => {
      active = false;
      window.clearTimeout(timer);
      if (writeTimer.current === timer) writeTimer.current = null;
    };
  }, [items, notify, retryCount, savedForLater]);

  function queueSnapshot(snapshot: CustomerCartSnapshot) {
    const request = writeQueue.current.then(() =>
      saveCustomerCart(snapshot),
    );
    writeQueue.current = request.then(
      () => undefined,
      () => undefined,
    );
    return request;
  }

  function persistAndNavigate(
    event: MouseEvent<HTMLAnchorElement>,
    path: string,
    blockIfItemsRemoved = false,
  ) {
    event.preventDefault();
    if (writeTimer.current !== null) {
      window.clearTimeout(writeTimer.current);
      writeTimer.current = null;
    }

    const currentRevision = ++revision.current;
    const snapshot: CustomerCartSnapshot = {
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      savedForLater: savedForLater.map(({ productId, quantity }) => ({
        productId,
        quantity,
      })),
    };
    setSyncError(false);
    const request = queueSnapshot(snapshot);
    void request.then(
      (result) => {
        if (currentRevision !== revision.current) return;
        const canonicalSnapshot = {
          items: result.items.map(({ productId, quantity }) => ({
            productId,
            quantity,
          })),
          savedForLater: result.savedForLater.map(
            ({ productId, quantity }) => ({ productId, quantity }),
          ),
        };
        if (!areCustomerCartSnapshotsEqual(canonicalSnapshot, snapshot)) {
          setItems(result.items);
          setSavedForLater(result.savedForLater);
        }
        const removed = Boolean(result.removedProductIds?.length);
        if (removed) {
          notify("Some products are no longer available and were removed.", "error");
        }
        if (removed && blockIfItemsRemoved) return;
        router.push(path);
      },
      (error: unknown) => {
        console.error("Could not save the customer cart before navigation", error);
        if (currentRevision !== revision.current) return;
        notify(
          error instanceof Error ? error.message : "The cart could not be saved.",
          "error",
        );
        setSyncError(true);
      },
    );
  }

  function moveItem(productId: string, from: CartMode) {
    const source = from === "cart" ? items : savedForLater;
    const item = source.find((entry) => entry.productId === productId);
    if (!item) return;

    if (from === "saved" && (item.product.stockQuantity ?? 0) < 1) {
      notify("This product is currently out of stock.", "error");
      return;
    }
    pendingAction.current = true;
    if (from === "cart") {
      setItems((current) =>
        current.filter((entry) => entry.productId !== productId),
      );
      setSavedForLater((current) => [...current, item]);
    } else {
      const stockLimit = Math.min(item.product.stockQuantity ?? 0, 100);
      setSavedForLater((current) =>
        current.filter((entry) => entry.productId !== productId),
      );
      setItems((current) => {
        const existing = current.find(
          (entry) => entry.productId === productId,
        );
        if (existing) {
          return current.map((entry) =>
            entry.productId === productId
              ? {
                  ...entry,
                  quantity: Math.min(
                    stockLimit,
                    entry.quantity + item.quantity,
                  ),
                }
              : entry,
          );
        }
        return [
          ...current,
          { ...item, quantity: Math.min(item.quantity, stockLimit) },
        ];
      });
    }
  }

  function removeItem(productId: string) {
    pendingAction.current = true;
    if (mode === "cart") {
      setItems((current) =>
        current.filter((entry) => entry.productId !== productId),
      );
    } else {
      setSavedForLater((current) =>
        current.filter((entry) => entry.productId !== productId),
      );
    }
  }

  function changeQuantity(productId: string, change: number) {
    pendingAction.current = true;
    setItems((current) =>
      current
        .map((item) => {
          if (item.productId !== productId) return item;
          const stockLimit = Math.min(item.product.stockQuantity ?? 100, 100);
          return {
            ...item,
            quantity: Math.min(stockLimit, item.quantity + change),
          };
        })
        .filter((item) => item.quantity > 0),
    );
  }

  return (
    <CustomerPortalLayout active="cart">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">
              Account / My Cart / {mode === "cart" ? "Shopping Cart" : "Saved for Later"}
            </span>
            <h1>{mode === "cart" ? "Shopping Cart" : "Saved for Later"}</h1>
            <p>
              {mode === "cart"
                ? "Review your cart items before checkout."
                : "Keep items here and move them back to your cart when ready."}
            </p>
          </div>
          <Link
            className="customer-orders-back"
            href={mode === "cart" ? "/account/cart/saved" : "/account/cart"}
            onClick={(event) =>
              persistAndNavigate(
                event,
                mode === "cart" ? "/account/cart/saved" : "/account/cart",
              )
            }
          >
            {mode === "cart" ? "Saved for Later" : "Shopping cart"}
          </Link>
        </div>

        {syncError && (
          <button
            className="customer-order-view"
            onClick={() => {
              pendingAction.current = true;
              setRetryCount((count) => count + 1);
            }}
            type="button"
          >
            Retry saving
          </button>
        )}

        {visibleItems.length ? (
          <>
            <section className="customer-wishlist-grid">
              {visibleItems.map((item) => {
                const stock = item.product.stockQuantity ?? 0;
                return (
                  <article className="customer-wishlist-card" key={item.productId}>
                    <Image
                      alt={item.product.name}
                      height={180}
                      src={item.product.image}
                      unoptimized
                      width={240}
                    />
                    <div>
                      <h2>{item.product.name}</h2>
                      <strong>
                        {item.product.price.toLocaleString("en-RW")} RWF
                      </strong>
                      <small>
                        {item.product.seller} · {stock > 0 ? "In stock" : "Out of stock"}
                      </small>
                      {mode === "cart" ? (
                        <div className="customer-wishlist-actions">
                          <button
                            aria-label={`Decrease ${item.product.name} quantity`}
                            className="customer-order-view"
                            onClick={() => changeQuantity(item.productId, -1)}
                            type="button"
                          >
                            <Minus aria-hidden="true" size={14} />
                          </button>
                          <span aria-live="polite">Qty {item.quantity}</span>
                          <button
                            aria-label={`Increase ${item.product.name} quantity`}
                            className="customer-order-view"
                            disabled={stock < 1 || item.quantity >= Math.min(stock, 100)}
                            onClick={() => changeQuantity(item.productId, 1)}
                            type="button"
                          >
                            <Plus aria-hidden="true" size={14} />
                          </button>
                        </div>
                      ) : (
                        <small>Saved quantity: {item.quantity}</small>
                      )}
                      <div className="customer-wishlist-actions">
                        <button
                          className="customer-order-view"
                          disabled={mode === "saved" && stock < 1}
                          onClick={() => moveItem(item.productId, mode)}
                          type="button"
                        >
                          {mode === "cart" ? (
                            <>
                              <Heart aria-hidden="true" size={15} /> Save for later
                            </>
                          ) : (
                            <>
                              <ShoppingCart aria-hidden="true" size={15} /> Move to cart
                            </>
                          )}
                        </button>
                        <button
                          aria-label={`Remove ${item.product.name}`}
                          className="customer-order-view"
                          onClick={() => removeItem(item.productId)}
                          type="button"
                        >
                          <Trash2 aria-hidden="true" size={15} /> Remove
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
            {mode === "cart" && (
              <section className="customer-cart-summary">
                <span>{items.reduce((count, item) => count + item.quantity, 0)} items</span>
                <strong>Subtotal: {subtotal.toLocaleString("en-RW")} RWF</strong>
                <Link
                  className="customer-dashboard-primary"
                  href="/checkout"
                  onClick={(event) =>
                    persistAndNavigate(event, "/checkout", true)
                  }
                >
                  Continue to checkout
                </Link>
              </section>
            )}
          </>
        ) : (
          <section className="customer-orders-empty">
            {mode === "cart" ? (
              <ShoppingCart aria-hidden="true" size={28} />
            ) : (
              <Heart aria-hidden="true" size={28} />
            )}
            <strong>
              {mode === "cart" ? "Your cart is empty" : "No saved cart items"}
            </strong>
            <span>
              {mode === "cart"
                ? "Browse the marketplace and add products to your cart."
                : "Use Save for Later in your shopping cart."}
            </span>
            <Link
              className="customer-order-view"
              href="/"
              onClick={(event) => persistAndNavigate(event, "/")}
            >
              Continue shopping
            </Link>
          </section>
        )}
      </div>
    </CustomerPortalLayout>
  );
}
