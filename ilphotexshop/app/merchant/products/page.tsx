import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Package, PackagePlus } from "lucide-react";
import MerchantProductActions from "@/components/merchant/product-actions";
import {
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import MerchantLoadingState from "@/components/merchant/loading-state";
import {
  getMerchantProducts,
  type MerchantProductFilter,
} from "@/lib/data-access/merchant-dashboard";
import { getCurrencySystemSettings } from "@/lib/data-access/super-admin-settings";
import {
  listProductsQuerySchema,
} from "@/lib/validation/products";
import { getActiveProductCategories } from "@/lib/data-access/products";

export const metadata: Metadata = {
  title: "My products | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MerchantProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantProductsPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantProductsPageContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const actor = await requireMerchantWorkspacePermission("products.view");
  const permissions = await getMerchantWorkspacePermissions(actor.id);
  return (
    <MerchantProductsContent
      canManage={Boolean(permissions?.isOwner || permissions?.permissions.includes("products.manage"))}
      searchParams={searchParams}
    />
  );
}

async function MerchantProductsContent({
  searchParams,
  canManage,
}: {
  searchParams: SearchParams;
  canManage: boolean;
}) {
  const [seller, params] = await Promise.all([
    requireMerchantPageUser(),
    searchParams,
  ]);
  const statusValue = typeof params.status === "string" ? params.status : "all";
  const filter: MerchantProductFilter =
    statusValue === "published" ||
    statusValue === "unpublished" ||
    statusValue === "out-of-stock" ||
    statusValue === "draft" ||
    statusValue === "pending" ||
    statusValue === "scheduled" ||
    statusValue === "rejected" ||
    statusValue === "hidden" ||
    statusValue === "featured" ||
    statusValue === "archived"
      ? statusValue
      : "all";
  const queryInput = {
    q: typeof params.q === "string" ? params.q : "",
    category: typeof params.category === "string" ? params.category : undefined,
    sort: typeof params.sort === "string" ? params.sort : undefined,
    limit: typeof params.limit === "string" ? params.limit : "20",
    offset: typeof params.offset === "string" ? params.offset : "0",
  };
  const parsedQuery = listProductsQuerySchema.safeParse(queryInput);
  const query = parsedQuery.success
    ? parsedQuery.data
    : listProductsQuerySchema.parse({});
  const [productData, categories, currencySettings] = await Promise.all([
    getMerchantProducts(
      seller,
      query,
      filter,
    ),
    getActiveProductCategories(),
    getCurrencySystemSettings(),
  ]);
  const priceFormat = new Intl.NumberFormat("en-RW", {
    style: "currency",
    currency: currencySettings.currency,
    minimumFractionDigits: currencySettings.decimalPlaces,
    maximumFractionDigits: currencySettings.decimalPlaces,
  });
  const { products, total, summary } = productData;
  const pageNumber = Math.floor(query.offset / query.limit) + 1;
  const pageCount = Math.max(1, Math.ceil(total / query.limit));
  const baseParams = new URLSearchParams();
  if (query.q) baseParams.set("q", query.q);
  if (query.category) baseParams.set("category", query.category);
  if (query.sort !== "recommended") baseParams.set("sort", query.sort);
  if (filter !== "all") baseParams.set("status", filter);
  baseParams.set("limit", String(query.limit));
  const previousParams = new URLSearchParams(baseParams);
  previousParams.set("offset", String(Math.max(0, query.offset - query.limit)));
  const nextParams = new URLSearchParams(baseParams);
  nextParams.set("offset", String(query.offset + query.limit));

  const statusViews: Record<
    MerchantProductFilter,
    { title: string; description: string }
  > = {
    all: { title: "My products", description: "Manage your listings, stock, and storefront visibility." },
    published: { title: "Published Products", description: "Listings visible in the marketplace storefront." },
    unpublished: { title: "Unpublished Products", description: "Listings hidden or awaiting publication." },
    "out-of-stock": { title: "Out of Stock", description: "Active listings that need to be restocked." },
    draft: { title: "Draft Products", description: "Listings saved but not submitted for publication." },
    pending: { title: "Pending Approval", description: "Listings awaiting Super Admin moderation." },
    scheduled: { title: "Scheduled Products", description: "Listings with a future publication date." },
    rejected: { title: "Rejected Products", description: "Listings returned with moderation feedback." },
    hidden: { title: "Hidden Products", description: "Listings currently removed from storefront visibility." },
    featured: { title: "Featured Products", description: "Published listings marked for featured placement." },
    archived: { title: "Archived Products", description: "Hidden listings kept for catalog history." },
  };
  const statusView = statusViews[filter];

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Products / {statusView.title}</div>
          <h1>{statusView.title}</h1>
          <p>{statusView.description}</p>
        </div>
        {canManage && <Link className="merchant-primary-action" href="/merchant/products/new">
          <PackagePlus size={17} /> Add product
        </Link>}
      </div>

      <section aria-label="Product summary" className="merchant-product-summary">
        <div><strong>{numberFormat.format(summary.totalProducts)}</strong><span>All products</span></div>
        <div><strong>{numberFormat.format(summary.publishedProducts)}</strong><span>Published</span></div>
        <div><strong>{numberFormat.format(summary.unpublishedProducts)}</strong><span>Unpublished</span></div>
        <div><strong>{numberFormat.format(summary.outOfStockProducts)}</strong><span>Out of stock</span></div>
        <div><strong>{numberFormat.format(summary.draftProducts)}</strong><span>Draft</span></div>
        <div><strong>{numberFormat.format(summary.pendingProducts)}</strong><span>Pending</span></div>
        <div><strong>{numberFormat.format(summary.scheduledProducts)}</strong><span>Scheduled</span></div>
        <div><strong>{numberFormat.format(summary.rejectedProducts)}</strong><span>Rejected</span></div>
        <div><strong>{numberFormat.format(summary.hiddenProducts)}</strong><span>Hidden</span></div>
        <div><strong>{numberFormat.format(summary.featuredProducts)}</strong><span>Featured</span></div>
        <div><strong>{numberFormat.format(summary.archivedProducts)}</strong><span>Archived</span></div>
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-product-filters">
          <nav aria-label="Filter products" className="merchant-filter-tabs">
            {[
              { label: "All", value: "all", count: summary.totalProducts },
              { label: "Published", value: "published", count: summary.publishedProducts },
              { label: "Unpublished", value: "unpublished", count: summary.unpublishedProducts },
            ].map((item) => {
              const paramsForTab = new URLSearchParams(baseParams);
              paramsForTab.delete("offset");
              if (item.value === "all") paramsForTab.delete("status");
              else paramsForTab.set("status", item.value);
              return (
                <Link
                  aria-current={filter === item.value ? "page" : undefined}
                  className={filter === item.value ? "is-active" : ""}
                  href={`/merchant/products${paramsForTab.size ? `?${paramsForTab}` : ""}`}
                  key={item.value}
                >
                  {item.label}<span>{numberFormat.format(item.count)}</span>
                </Link>
              );
            })}
          </nav>
          <form action="/merchant/products" className="merchant-filter-form" method="get">
            <label>
              <span>Listing status</span>
              <select defaultValue={filter === "all" ? "" : filter} name="status">
                <option value="">All statuses</option>
                <option value="published">Published</option>
                <option value="out-of-stock">Out of stock</option>
                <option value="draft">Draft</option>
                <option value="pending">Pending review</option>
                <option value="scheduled">Scheduled</option>
                <option value="rejected">Rejected</option>
                <option value="hidden">Hidden</option>
                <option value="featured">Featured</option>
                <option value="archived">Archived</option>
                <option value="unpublished">Unpublished</option>
              </select>
            </label>
            <label>
              <span>Category</span>
              <select defaultValue={query.category ?? ""} name="category">
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Sort by</span>
              <select defaultValue={query.sort} name="sort">
                <option value="recommended">Newest</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="rating">Rating</option>
              </select>
            </label>
            {query.q && <input name="q" type="hidden" value={query.q} />}
            <button className="merchant-primary-action" type="submit">Apply</button>
          </form>
        </div>

        {products.length ? (
          <>
            <div className="merchant-table-wrap">
              <table className="merchant-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Category</th>
                    <th scope="col">Price</th>
                    <th scope="col">Stock</th>
                    <th scope="col">Rating</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="merchant-product-cell">
                          <Image
                            alt=""
                            className="merchant-product-thumb"
                            height={44}
                            src={product.image}
                            unoptimized
                            width={44}
                          />
                          <div>
                            <strong>{product.name}</strong>
                            {product.sku && <small>SKU: {product.sku}</small>}
                          </div>
                        </div>
                      </td>
                      <td>{product.category}</td>
                      <td>
                        {product.minimumPrice !== null &&
                        product.maximumPrice !== null
                          ? `Quote only · ${priceFormat.format(product.minimumPrice)}–${priceFormat.format(product.maximumPrice)}`
                          : priceFormat.format(product.price)}
                      </td>
                      <td>{numberFormat.format(product.stockQuantity)}</td>
                      <td>{product.rating.toFixed(1)} ({product.reviewCount})</td>
                      <td>
                        <span className={`merchant-status is-${product.isPublished ? "published" : "unpublished"}`}>
                          {product.isPublished
                            ? "Published"
                            : product.moderationStatus === "pending"
                              ? "Pending review"
                              : product.moderationStatus === "scheduled"
                                ? "Scheduled"
                                : product.moderationStatus === "rejected"
                                  ? "Rejected"
                                  : product.moderationStatus === "hidden"
                                    ? "Hidden"
                                    : "Draft"}
                        </span>
                        {!product.isPublished && product.scheduledAt && (
                          <small>
                            Publish at{" "}
                            {new Intl.DateTimeFormat("en-RW", {
                              dateStyle: "medium",
                              timeStyle: "short",
                              timeZone: product.scheduledTimezone ?? "UTC",
                            }).format(product.scheduledAt)}{" "}
                            ({product.scheduledTimezone ?? "UTC"})
                          </small>
                        )}
                        {product.moderationStatus === "rejected" && product.moderationReason && (
                          <small>Reason: {product.moderationReason}</small>
                        )}
                      </td>
                      <td>                      <MerchantProductActions
                        archived={Boolean(product.archivedAt)}
                        canManage={canManage}
                        id={product.id}
                      /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="merchant-pagination">
              <span>
                Showing {total ? query.offset + 1 : 0}–{Math.min(query.offset + query.limit, total)} of {numberFormat.format(total)}
              </span>
              <div>
                {query.offset > 0 && (
                  <Link className="merchant-secondary-action" href={`/merchant/products?${previousParams}`}>
                    Previous
                  </Link>
                )}
                <span>Page {pageNumber} of {pageCount}</span>
                {query.offset + query.limit < total && (
                  <Link className="merchant-primary-action" href={`/merchant/products?${nextParams}`}>
                    Next
                  </Link>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="merchant-empty-state">
            <Package aria-hidden="true" size={27} />
            <strong>{query.q ? "No matching products" : `No ${statusView.title.toLowerCase()}`}</strong>
            <span>
              {query.q
                ? "Try a different search or remove filters."
                : "Create a product listing to add it to your catalog."}
            </span>
            {!query.q && (
              <Link className="merchant-primary-action" href="/merchant/products/new">
                <PackagePlus size={16} /> Add product
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
