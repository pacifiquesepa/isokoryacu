import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import WishlistActions from "@/components/customer/wishlist-actions";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerWishlist } from "@/lib/data-access/customer-profile";

export const metadata: Metadata = { title: "Recently viewed | ILPhotoX Shop" };
const money = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default async function CustomerRecentlyViewedPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading recently viewed…</div>}>
      <CustomerRecentlyViewedContent />
    </Suspense>
  );
}

async function CustomerRecentlyViewedContent() {
  await connection();
  const customer = await requireCustomerPageUser("/account/wishlist/recent");
  const { recentlyViewed } = await getCustomerWishlist(customer);
  return (
    <CustomerPortalLayout active="wishlist">
      <div className="customer-orders-page-heading">
        <div><div className="customer-orders-breadcrumb">Customer workspace / Wishlist / Recently Viewed</div><h1>Recently Viewed</h1><p>Your latest product views, most recent first.</p></div>
        <Link className="customer-order-card-action" href="/account/wishlist">My Wishlist</Link>
      </div>
      {recentlyViewed.length ? (
        <section className="customer-wishlist-grid">
          {recentlyViewed.map((item) => (
            <article className="customer-wishlist-card" key={item.id}>
              <Image alt={item.product.name} height={180} src={item.product.image} unoptimized width={240} />
              <div>
                <span>{item.product.category}</span>
                <h2>{item.product.name}</h2>
                <strong>{money.format(item.product.price)} RWF</strong>
                <small>Viewed {dateFormat.format(item.viewedAt)} UTC</small>
                <WishlistActions productId={item.product.id} productName={item.product.name} stockQuantity={item.product.stockQuantity} />
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="customer-orders-empty"><strong>No recently viewed products</strong><span>Products you open in the marketplace will appear here.</span></section>
      )}
    </CustomerPortalLayout>
  );
}
