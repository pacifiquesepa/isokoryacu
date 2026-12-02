import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ChartNoAxesCombined,
  Heart,
  Package,
  ShoppingBag,
  ShoppingCart,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import { requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import { getMerchantAnalyticsData } from "@/lib/data-access/merchant-dashboard";

export const metadata: Metadata = {
  title: "Product Analytics | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");

export default function MerchantAnalyticsPage() {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading analytics…</div>}>
      <MerchantAnalyticsContent />
    </Suspense>
  );
}

async function MerchantAnalyticsContent() {
  await requireMerchantWorkspacePermission("analytics.view");
  const merchant = await requireMerchantPageUser();
  const data = await getMerchantAnalyticsData(merchant);
  const viewedProducts = data.trendingProducts.filter((product) => product.views > 0);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading" id="sales-analytics">
        <div>
          <div className="merchant-breadcrumb">Workspace / Product Analytics</div>
          <h1>Product Analytics</h1>
          <p>Verified sales, revenue, units and ratings · {data.period}</p>
        </div>
      </div>
      <section aria-label="Analytics summary" className="merchant-metrics">
        <article className="merchant-metric-card is-blue">
          <span className="merchant-metric-top">Product views</span>
          <strong>{numberFormat.format(data.productViews)}</strong>
          <small>Recorded storefront views · last 30 days</small>
        </article>
        <article className="merchant-metric-card is-purple">
          <span className="merchant-metric-top">New reviews</span>
          <strong>{numberFormat.format(data.productReviews)}</strong>
          <small>Customer ratings received · last 30 days</small>
        </article>
        <article className="merchant-metric-card is-yellow">
          <span className="merchant-metric-top">Wishlist</span>
          <strong>{numberFormat.format(data.favorites)}</strong>
          <small>
            Current customer saves · {numberFormat.format(data.wishlistAdds)} added and{" "}
            {numberFormat.format(data.wishlistRemovals)} removed in 30 days
          </small>
        </article>
        <article id="conversion-rate" className="merchant-metric-card is-green">
          <span className="merchant-metric-top">
            Cart-to-purchase
            <span className="merchant-metric-icon is-green"><ShoppingCart size={18} /></span>
          </span>
          <strong>{data.cart.conversionRate.toFixed(2)}%</strong>
          <small>
            Carted product/customer-session pairs with a verified completed order
          </small>
        </article>
        <article className="merchant-metric-card is-blue">
          <span className="merchant-metric-top">Cart additions</span>
          <strong>{numberFormat.format(data.cart.additions)}</strong>
          <small>
            {numberFormat.format(data.cart.unitsAdded)} item units added across{" "}
            {numberFormat.format(data.cart.sessions)} tracked carts ·{" "}
            {numberFormat.format(data.cart.removals)} complete removals · last 30 days
          </small>
        </article>
        <article className="merchant-metric-card is-yellow">
          <span className="merchant-metric-top">
            Customer insights
            <span className="merchant-metric-icon is-yellow"><Users size={18} /></span>
          </span>
          <strong>{numberFormat.format(data.customers.unique)} buyers</strong>
          <small>
            {numberFormat.format(data.customers.returning)} repeat buyers ·{" "}
            {data.customers.repeatRate.toFixed(1)}% repeat rate
          </small>
        </article>
        <article className="merchant-metric-card is-blue">
          <span className="merchant-metric-top">
            Revenue
            <span className="merchant-metric-icon is-blue"><ChartNoAxesCombined size={18} /></span>
          </span>
          <strong>{numberFormat.format(data.totalRevenue)} RWF</strong>
          <small>Paid, delivered/fulfilled sales · excludes open or paid refunds</small>
        </article>
        <article className="merchant-metric-card is-green">
          <span className="merchant-metric-top">
            Units sold
            <span className="merchant-metric-icon is-green"><ShoppingBag size={18} /></span>
          </span>
          <strong>{numberFormat.format(data.totalUnits)}</strong>
          <small>Across {numberFormat.format(data.salesOrders)} verified completed orders</small>
        </article>
        <article className="merchant-metric-card is-yellow">
          <span className="merchant-metric-top">
            Average rating
            <span className="merchant-metric-icon is-yellow"><Star size={18} /></span>
          </span>
          <strong>{data.averageRating.toFixed(1)} / 5</strong>
          <small>Across rated products</small>
        </article>
        <article className="merchant-metric-card is-red">
          <span className="merchant-metric-top">
            Cancelled orders
            <span className="merchant-metric-icon is-red"><Package size={18} /></span>
          </span>
          <strong>{numberFormat.format(data.cancelledOrders)}</strong>
          <small>Excluded from revenue</small>
        </article>
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="product-views">
        <div className="merchant-panel-heading">
          <div>
            <h2>Product views</h2>
            <p>Top products by recorded storefront views in the last 30 days.</p>
          </div>
        </div>
        {viewedProducts.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Views</th>
                  <th scope="col">Previous 30 days</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {viewedProducts.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{numberFormat.format(product.views)}</td>
                    <td>{numberFormat.format(product.previousViews)}</td>
                    <td>
                      {product.viewChange === null
                        ? "New activity"
                        : `${product.viewChange >= 0 ? "+" : ""}${product.viewChange.toFixed(1)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <Package aria-hidden="true" size={28} />
            <strong>No product views recorded yet</strong>
            <span>Storefront views for your products will appear here.</span>
          </div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="trends">
        <div className="merchant-panel-heading">
          <div>
            <h2>Daily trends</h2>
            <p>
              Recorded activity by UTC day for the last 30 days; completed orders are
              grouped by their order date.
            </p>
          </div>
        </div>
        <div className="merchant-table-wrap">
          <table className="merchant-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Views</th>
                <th scope="col">Cart additions</th>
                <th scope="col">Cart removals</th>
                <th scope="col">Wishlist added / removed</th>
                <th scope="col">Completed orders (order date)</th>
              </tr>
            </thead>
            <tbody>
              {data.dailyTrends.map((day) => (
                <tr key={day.date.toISOString()}>
                  <td>{new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", dateStyle: "medium" }).format(day.date)}</td>
                  <td>{numberFormat.format(day.views)}</td>
                  <td>{numberFormat.format(day.additions)}</td>
                  <td>{numberFormat.format(day.removals)}</td>
                  <td>
                    {numberFormat.format(day.wishlistAdds)} /{" "}
                    {numberFormat.format(day.wishlistRemovals)}
                  </td>
                  <td>{numberFormat.format(day.completedOrders)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="cart-performance">
        <div className="merchant-panel-heading">
          <div>
            <h2>Cart performance</h2>
            <p>
              {numberFormat.format(data.cart.abandonedProductPairs)} carted product pairs
              were not removed or checked out within 24 hours. Pair conversion:{" "}
              {numberFormat.format(data.cart.convertedProductPairs)} of{" "}
              {numberFormat.format(data.cart.productPairs)}.
            </p>
          </div>
        </div>
        {data.cartProducts.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Add actions</th>
                  <th scope="col">Units added</th>
                  <th scope="col">Cart sessions</th>
                  <th scope="col">Sessions purchased</th>
                </tr>
              </thead>
              <tbody>
                {data.cartProducts.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{numberFormat.format(product.additions)}</td>
                    <td>{numberFormat.format(product.units)}</td>
                    <td>{numberFormat.format(product.carts)}</td>
                    <td>{numberFormat.format(product.convertedCarts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <ShoppingCart aria-hidden="true" size={28} />
            <strong>No cart activity recorded yet</strong>
            <span>New add-to-cart events will appear here.</span>
          </div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="customer-insights">
        <div className="merchant-panel-heading">
          <div>
            <h2>Customer insights</h2>
            <p>
              Average verified order value:{" "}
              {numberFormat.format(data.customers.averageOrderValue)} RWF. Customer
              names are shown without contact details.
            </p>
          </div>
        </div>
        {data.customers.top.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Customer</th>
                  <th scope="col">Completed orders</th>
                  <th scope="col">Units</th>
                  <th scope="col">Merchant spend</th>
                </tr>
              </thead>
              <tbody>
                {data.customers.top.map((customer, index) => (
                  <tr key={`${customer.name}-${index}`}>
                    <td><strong>{customer.name}</strong></td>
                    <td>{numberFormat.format(customer.orders)}</td>
                    <td>{numberFormat.format(customer.units)}</td>
                    <td>{numberFormat.format(customer.purchases)} RWF</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <Users aria-hidden="true" size={28} />
            <strong>No verified customer purchases yet</strong>
            <span>Customer insights appear after a paid completed order.</span>
          </div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="wishlist-products">
        <div className="merchant-panel-heading">
          <div>
            <h2>Most wishlisted products</h2>
            <p>Ranked by active customer saves; historical add/remove activity is recorded separately.</p>
          </div>
        </div>
        {data.wishlistProducts.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Current customer saves</th>
                </tr>
              </thead>
              <tbody>
                {data.wishlistProducts.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{numberFormat.format(product.saves)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <Heart aria-hidden="true" size={28} />
            <strong>No active wishlists</strong>
            <span>Customer saves appear here when products are wishlisted.</span>
          </div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="trending-products">
        <div className="merchant-panel-heading">
          <div>
            <h2>Trending products</h2>
            <p>Ranked by product views this month, compared with the previous 30 days.</p>
          </div>
        </div>
        {data.trendingProducts.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Views</th>
                  <th scope="col">Previous 30 days</th>
                  <th scope="col">View change</th>
                  <th scope="col">Cart adds</th>
                  <th scope="col">Current saves</th>
                </tr>
              </thead>
              <tbody>
                {data.trendingProducts.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{numberFormat.format(product.views)}</td>
                    <td>{numberFormat.format(product.previousViews)}</td>
                    <td>
                      {product.viewChange === null
                        ? "New activity"
                        : `${product.viewChange >= 0 ? "+" : ""}${product.viewChange.toFixed(1)}%`}
                    </td>
                    <td>{numberFormat.format(product.cartAdds)}</td>
                    <td>{numberFormat.format(product.currentSaves)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <TrendingUp aria-hidden="true" size={28} />
            <strong>No product engagement yet</strong>
            <span>Views, cart additions and saves will surface here.</span>
          </div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section" id="best-sellers">
        <div className="merchant-panel-heading">
          <div>
            <h2>Best sellers</h2>
            <p>Products ranked by verified item revenue.</p>
          </div>
        </div>
        {data.bestSellers.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Units sold</th>
                  <th scope="col">Order lines</th>
                  <th scope="col">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.bestSellers.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{numberFormat.format(product.quantity)}</td>
                    <td>{numberFormat.format(product.orders)}</td>
                    <td>{numberFormat.format(product.revenue)} RWF</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <ChartNoAxesCombined aria-hidden="true" size={28} />
            <strong>No sales in this period</strong>
            <span>Sales analytics will appear after the first verified order.</span>
          </div>
        )}
      </section>

      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div>
            <h2>Catalog performance</h2>
            <p>Ratings and inventory for all your listings.</p>
          </div>
        </div>
        {data.products.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Rating</th>
                  <th scope="col">Reviews</th>
                  <th scope="col">Stock</th>
                  <th scope="col">Visibility</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{product.rating.toFixed(1)} / 5</td>
                    <td>{numberFormat.format(product.reviewCount)}</td>
                    <td>{numberFormat.format(product.stockQuantity)}</td>
                    <td>
                      <span className={`merchant-status is-${product.isPublished ? "published" : "unpublished"}`}>
                        {product.isPublished ? "Published" : "Unpublished"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <Package aria-hidden="true" size={28} />
            <strong>No catalog data yet</strong>
            <span>Add products to start measuring catalog performance.</span>
          </div>
        )}
      </section>

      <div className="merchant-info-banner" role="note">
        Cart and wishlist analytics include events recorded since tracking was enabled.
        Cart conversion counts unique product/cart-session pairs linked to paid,
        delivered/fulfilled orders.
      </div>
    </div>
  );
}
