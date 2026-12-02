import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart } from "lucide-react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import WishlistActions from "@/components/customer/wishlist-actions";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerWishlist } from "@/lib/data-access/customer-profile";

export const metadata: Metadata = {
  title: "My wishlist | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const money = new Intl.NumberFormat("en-RW");

export default async function CustomerWishlistPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading wishlist…</div>}>
      <CustomerWishlistContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomerWishlistContent({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  await connection();
  const [customer, params] = await Promise.all([
    requireCustomerPageUser("/account/wishlist"),
    searchParams,
  ]);
  const { favorites } = await getCustomerWishlist(customer);
  const selected = params.view
    ? favorites.find((item) => item.product.id === params.view)
    : null;

  if (selected) {
    const fields = [
      { label: "Product", value: selected.product.name },
      { label: "Merchant", value: selected.product.seller },
      { label: "Category", value: selected.product.category },
      { label: "Price", value: `${money.format(selected.product.price)} RWF` },
      {
        label: "Previous price",
        value: selected.product.previousPrice
          ? `${money.format(selected.product.previousPrice)} RWF`
          : "No discount",
      },
      { label: "Stock", value: String(selected.product.stockQuantity) },
      { label: "Rating", value: `${selected.product.rating.toFixed(1)} / 5` },
      { label: "Reviews", value: String(selected.product.reviewCount) },
      { label: "Saved", value: selected.savedAt.toLocaleString("en-RW") },
    ];
    return (
      <CustomerPortalLayout active="wishlist">
        <div className="customer-orders-page-heading">
          <div>
            <div className="customer-orders-breadcrumb">Customer workspace / Wishlist / Saved product</div>
            <h1>{selected.product.name}</h1>
          </div>
          <Link className="customer-order-card-action" href="/account/wishlist">
            Back to wishlist
          </Link>
        </div>
        <section className="customer-wishlist-detail">
          {selected.product.image && (
            <Image alt={selected.product.name} height={220} src={selected.product.image} unoptimized width={220} />
          )}
          <dl className="customer-wishlist-detail-list">
            {fields.map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
          <WishlistActions
            productId={selected.product.id}
            productName={selected.product.name}
            stockQuantity={selected.product.stockQuantity}
          />
          <SuperAdminRecordActions
            fields={fields}
            recordId={selected.product.id}
            title={`Wishlist - ${selected.product.name}`}
          />
        </section>
      </CustomerPortalLayout>
    );
  }

  return (
    <CustomerPortalLayout active="wishlist">
      <div className="customer-orders-page-heading">
        <div>
          <div className="customer-orders-breadcrumb">Customer workspace / Wishlist</div>
          <h1>My Wishlist</h1>
          <p>Products you saved to buy later.</p>
        </div>
        <Link className="customer-order-card-action" href="/account/wishlist/recent">
          Recently viewed
        </Link>
      </div>
      <section aria-label="Wishlist summary" className="customer-payment-stats">
        <article className="customer-payment-stat-card is-blue">
          <span className="customer-payment-stat-icon is-blue"><Heart size={18} /></span>
          <div className="customer-payment-stat-copy"><small>Saved products</small><strong>{favorites.length}</strong><span>In your wishlist</span></div>
        </article>
      </section>
      {favorites.length ? (
        <section className="customer-orders-table-wrap">
          <table className="customer-orders-table">
            <thead>
              <tr><th>Product</th><th>Merchant</th><th>Price</th><th>Stock</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {favorites.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.product.name}</strong><small>{item.product.category}</small></td>
                  <td>{item.product.seller}</td>
                  <td>{money.format(item.product.price)} RWF</td>
                  <td>{item.product.stockQuantity}</td>
                  <td>{item.product.stockQuantity > 0 ? "In stock" : "Out of stock"}</td>
                  <td>
                    <div className="customer-wishlist-actions">
                      <Link className="customer-order-view" href={`/account/wishlist?view=${encodeURIComponent(item.product.id)}`}>
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="customer-orders-empty">
          <Heart aria-hidden="true" size={28} />
          <strong>Your wishlist is empty</strong>
          <span>Save products while browsing the marketplace.</span>
          <Link className="customer-order-card-action" href="/">Browse products</Link>
        </section>
      )}
    </CustomerPortalLayout>
  );
}
