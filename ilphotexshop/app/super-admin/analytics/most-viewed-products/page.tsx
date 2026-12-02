import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Eye } from "lucide-react";
import SuperAdminAnalyticsReportExports from "@/components/super-admin/analytics-report-exports";
import {
  getSuperAdminMostViewedProducts,
  type SuperAdminAnalyticsReport,
} from "@/lib/data-access/super-admin-analytics";
import { resolveAnalyticsDateRange } from "@/lib/validation/super-admin-analytics";

export const metadata: Metadata = {
  title: "Most Viewed Products | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const numberFormat = new Intl.NumberFormat("en-RW");

export default async function MostViewedProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const { range, error } = resolveAnalyticsDateRange(params.from, params.to);
  const report = await getSuperAdminMostViewedProducts(range);
  const reportForExport: SuperAdminAnalyticsReport = {
    title: "Most Viewed Products",
    description: "Top 100 products ranked by recorded storefront views.",
    notice:
      "The product list is limited to the top 100. Total recorded views and unique authenticated viewers cover the selected date range; anonymous views are not attributed to accounts.",
    rangeLabel: `${range.from} – ${range.to}`,
    dateRange: { from: range.from, to: range.to, max: range.max },
    metrics: [
      {
        label: "Recorded views",
        value: report.totalViews,
        detail: "All recorded product views in this period",
        tone: "blue",
        href: "/super-admin/analytics/most-viewed-products",
      },
      {
        label: "Unique authenticated viewers",
        value: report.uniqueAuthenticatedViewers,
        detail: "Distinct signed-in accounts that viewed a product",
        tone: "green",
        href: "/super-admin/analytics/most-viewed-products",
      },
      {
        label: "Products ranked",
        value: report.products.length,
        detail: "Top 100 products by recorded views",
        tone: "yellow",
        href: "/super-admin/analytics/most-viewed-products",
      },
    ],
    columns: ["Product", "Category", "Status", "View activity"],
    rows: report.products.map((product) => ({
      id: product.id,
      label: product.name,
      detail: product.category,
      indicator: product.isPublished ? "Published" : "Not published",
      metric: `${numberFormat.format(product.views)} views · ${numberFormat.format(product.authenticatedViewers)} authenticated viewers`,
      href: `/super-admin/records/products/${encodeURIComponent(product.id)}`,
    })),
  };

  return (
    <div className="super-admin-analytics-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Analytics &amp; Reports / Most Viewed Products
          </div>
          <h1>Most Viewed Products</h1>
          <p>Recorded storefront product views in the selected period.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/analytics/generated-reports">
          <ArrowLeft aria-hidden="true" size={16} /> Generated reports
        </Link>
      </div>

      <div className="super-admin-analytics-controls">
        <form
          action="/super-admin/analytics/most-viewed-products"
          className="super-admin-analytics-date-filter"
          method="get"
        >
          <label>
            From
            <input defaultValue={range.from} max={range.max} name="from" required type="date" />
          </label>
          <label>
            To
            <input defaultValue={range.to} max={range.max} name="to" required type="date" />
          </label>
          <button type="submit">Apply</button>
        </form>
      </div>

      {error && (
        <p className="super-admin-analytics-range-error" role="alert">
          {error} Showing the default 30-day period.
        </p>
      )}

      <section aria-label="Most viewed products summary" className="super-admin-records-summary">
        <article className="super-admin-summary-card">
          <span>Recorded views</span>
          <strong>{numberFormat.format(report.totalViews)}</strong>
        </article>
        <article className="super-admin-summary-card is-approved">
          <span>Unique authenticated viewers</span>
          <strong>{numberFormat.format(report.uniqueAuthenticatedViewers)}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span>Viewed products</span>
          <strong>{numberFormat.format(report.products.length)}</strong>
        </article>
      </section>

      <p className="super-admin-data-note" role="note">
        A view is a recorded storefront event. Anonymous views count toward product
        totals but cannot be attributed to a unique account.
      </p>

      <section className="super-admin-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Product ranking</h2>
            <p>Top 100 products by recorded views.</p>
          </div>
          <SuperAdminAnalyticsReportExports report={reportForExport} />
        </div>
        {report.products.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Views</th>
                  <th>Authenticated viewers</th>
                  <th>Status</th>
                  <th>View</th>
                </tr>
              </thead>
              <tbody>
                {report.products.map((product, index) => (
                  <tr key={product.id}>
                    <td>{index + 1}</td>
                    <td>
                      <Link href={`/super-admin/records/products/${encodeURIComponent(product.id)}`}>
                        <strong>{product.name}</strong>
                      </Link>
                    </td>
                    <td>{product.category}</td>
                    <td>{numberFormat.format(product.views)}</td>
                    <td>{numberFormat.format(product.authenticatedViewers)}</td>
                    <td>{product.isPublished ? "Published" : "Not published"}</td>
                    <td>
                      <Link
                        aria-label={`View product ${product.name}`}
                        className="super-admin-view-action"
                        href={`/super-admin/records/products/${encodeURIComponent(product.id)}`}
                      >
                        <Eye aria-hidden="true" size={15} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="super-admin-records-empty">
            <Eye aria-hidden="true" size={24} />
            <strong>No product views recorded</strong>
            <span>Views recorded in this period will appear here.</span>
          </div>
        )}
      </section>
    </div>
  );
}
