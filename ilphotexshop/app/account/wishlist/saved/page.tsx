import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import WishlistActions from "@/components/customer/wishlist-actions";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerWishlist } from "@/lib/data-access/customer-profile";

export const metadata: Metadata = { title: "Saved products | ILPhotoX Shop" };
const money = new Intl.NumberFormat("en-RW");

export default async function CustomerSavedProductsPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading saved products…</div>}>
      <CustomerSavedProductsContent />
    </Suspense>
  );
}

async function CustomerSavedProductsContent() {
  await connection();
  const customer = await requireCustomerPageUser("/account/wishlist/saved");
  const { favorites } = await getCustomerWishlist(customer);
  return (
    <CustomerPortalLayout active="wishlist">
      <div className="customer-orders-page-heading">
        <div><div className="customer-orders-breadcrumb">Customer workspace / Wishlist / Saved Products</div><h1>Saved Products</h1><p>All products currently saved for later.</p></div>
        <Link className="customer-order-card-action" href="/account/wishlist">My Wishlist</Link>
      </div>
      {favorites.length ? (
        <section className="customer-wishlist-grid">
          {favorites.map((item) => (
            <article className="customer-wishlist-card" key={item.id}>
              <Image alt={item.product.name} height={180} src={item.product.image} unoptimized width={240} />
              <div>
                <span>{item.product.category}</span>
                <h2>{item.product.name}</h2>
                <strong>{money.format(item.product.price)} RWF</strong>
                <small>{item.product.seller} · {item.product.stockQuantity > 0 ? "In stock" : "Out of stock"}</small>
                <WishlistActions productId={item.product.id} productName={item.product.name} stockQuantity={item.product.stockQuantity} />
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="customer-orders-empty"><strong>No saved products</strong><span>Use the heart button on marketplace products to save them here.</span></section>
      )}
    </CustomerPortalLayout>
  );
}
