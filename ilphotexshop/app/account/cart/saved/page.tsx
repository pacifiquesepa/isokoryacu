import type { Metadata } from "next";
import { Suspense } from "react";
import CustomerCartManager from "@/components/customer/customer-cart-manager";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerCart } from "@/lib/data-access/customer-cart";

export const metadata: Metadata = {
  title: "Saved for later | Customer account",
  robots: { index: false, follow: false },
};

export default function SavedForLaterPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading saved items…</div>}>
      <SavedForLaterContent />
    </Suspense>
  );
}

async function SavedForLaterContent() {
  const customer = await requireCustomerPageUser("/account/cart/saved");
  const cart = await getCustomerCart(customer.id);
  return (
    <CustomerCartManager
      initialItems={cart.items}
      initialSavedForLater={cart.savedForLater}
      mode="saved"
    />
  );
}
