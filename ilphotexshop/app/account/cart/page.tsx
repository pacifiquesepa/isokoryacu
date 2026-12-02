import type { Metadata } from "next";
import { Suspense } from "react";
import CustomerCartManager from "@/components/customer/customer-cart-manager";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerCart } from "@/lib/data-access/customer-cart";

export const metadata: Metadata = {
  title: "Shopping cart | Customer account",
  robots: { index: false, follow: false },
};

export default function CustomerCartPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading cart…</div>}>
      <CustomerCartContent />
    </Suspense>
  );
}

async function CustomerCartContent() {
  const customer = await requireCustomerPageUser("/account/cart");
  const cart = await getCustomerCart(customer.id);
  return (
    <CustomerCartManager
      initialItems={cart.items}
      initialSavedForLater={cart.savedForLater}
      mode="cart"
    />
  );
}
