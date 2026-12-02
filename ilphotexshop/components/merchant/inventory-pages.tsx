import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  History,
  PackageCheck,
  PackageX,
  SlidersHorizontal,
} from "lucide-react";
import MerchantInventoryAdjustForm from "@/components/merchant/inventory-adjust-form";
import MerchantTableExportActions, {
  type MerchantTableExportRecord,
} from "@/components/merchant/merchant-table-export-actions";
import type {
  MerchantInventoryProduct,
  MerchantStockMovement,
} from "@/lib/data-access/merchant-inventory";

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

const inventoryViews = [
  { label: "Stock Overview", href: "/merchant/inventory", key: "overview" },
  { label: "All Inventory", href: "/merchant/inventory/all", key: "all" },
  { label: "Low Stock", href: "/merchant/inventory/low-stock", key: "low-stock" },
  { label: "Out of Stock", href: "/merchant/inventory/out-of-stock", key: "out-of-stock" },
  { label: "Stock Adjustments", href: "/merchant/inventory/adjustments", key: "adjustments" },
  { label: "Stock Movement History", href: "/merchant/inventory/movements", key: "movements" },
  { label: "Stock Alerts", href: "/merchant/inventory/alerts", key: "alerts" },
];

export function MerchantInventoryNavigation({ active }: { active: string }) {
  return (
    <nav aria-label="Inventory pages" className="merchant-filter-tabs">
      {inventoryViews.map((view) => (
        <Link
          aria-current={active === view.key ? "page" : undefined}
          className={active === view.key ? "is-active" : ""}
          href={view.href}
          key={view.key}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  );
}

export function MerchantInventoryStockTable({
  products,
  showAdjustments = false,
}: {
  products: MerchantInventoryProduct[];
  showAdjustments?: boolean;
}) {
  if (!products.length) {
    return (
      <div className="merchant-empty-state">
        <strong>No products in this view</strong>
        <span>Add products or check another inventory section.</span>
      </div>
    );
  }

  const exportRecords: MerchantTableExportRecord[] = products.map((product) => ({
    title: product.name,
    fields: [
      { label: "SKU", value: product.sku ?? "—" },
      { label: "Category", value: product.category },
      { label: "On hand", value: numberFormat.format(product.stockQuantity) },
      { label: "Alert threshold", value: numberFormat.format(product.lowStockThreshold) },
      {
        label: "Status",
        value:
          product.stockQuantity === 0
            ? "Out of stock"
            : product.isLowStock
              ? "Low stock"
              : product.isPublished
                ? "In stock"
                : "Unpublished",
      },
      { label: "Last updated", value: dateFormat.format(product.updatedAt) },
    ],
  }));

  return (
    <>
      <MerchantTableExportActions
        records={exportRecords}
        title={showAdjustments ? "Stock adjustments" : "Inventory"}
      />
      <div className="merchant-table-wrap is-polished-table is-inventory-table">
        <table className="merchant-table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">SKU</th>
              <th scope="col">Category</th>
              <th scope="col">On hand</th>
              <th scope="col">Alert at</th>
              <th scope="col">Status</th>
              <th scope="col">Action</th>
              {showAdjustments && <th scope="col">Adjust stock</th>}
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
                    <strong>{product.name}</strong>
                  </div>
                </td>
                <td>{product.sku || "—"}</td>
                <td>{product.category}</td>
                <td>{numberFormat.format(product.stockQuantity)}</td>
                <td>{numberFormat.format(product.lowStockThreshold)}</td>
                <td>
                  <span
                    className={`merchant-status ${
                      product.stockQuantity === 0
                        ? "is-cancelled"
                        : product.isLowStock
                          ? "is-pending"
                          : "is-fulfilled"
                    }`}
                  >
                    {product.stockQuantity === 0
                      ? "Out of stock"
                      : product.isLowStock
                        ? "Low stock"
                        : product.isPublished
                          ? "In stock"
                          : "Unpublished"}
                  </span>
                </td>
                <td>
                  <Link
                    className="merchant-table-action"
                    href={`/merchant/products/${encodeURIComponent(product.id)}`}
                  >
                    View
                  </Link>
                </td>
                {showAdjustments && (
                  <td>
                    <MerchantInventoryAdjustForm
                      productId={product.id}
                      quantity={product.stockQuantity}
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function MerchantStockMovementTable({
  movements,
}: {
  movements: MerchantStockMovement[];
}) {
  if (!movements.length) {
    return (
      <div className="merchant-empty-state">
        <strong>No stock movements yet</strong>
        <span>Opening balances, sales, returns, and adjustments will appear here.</span>
      </div>
    );
  }

  const exportRecords: MerchantTableExportRecord[] = movements.map((movement) => ({
    title: `${movement.productName} · ${dateFormat.format(movement.createdAt)}`,
    fields: [
      { label: "Date", value: dateFormat.format(movement.createdAt) },
      { label: "Product", value: movement.productName },
      { label: "Movement", value: movement.type.replaceAll("_", " ") },
      {
        label: "Change",
        value: `${movement.quantityChange > 0 ? "+" : ""}${numberFormat.format(movement.quantityChange)}`,
      },
      {
        label: "Before → after",
        value: `${numberFormat.format(movement.quantityBefore)} → ${numberFormat.format(movement.quantityAfter)}`,
      },
      { label: "Reason", value: movement.reason },
      {
        label: "Recorded by",
        value: movement.actor
          ? `${movement.actor.name} · ${movement.actor.email}`
          : "System",
      },
    ],
  }));

  return (
    <>
      <MerchantTableExportActions
        records={exportRecords}
        title="Stock movement history"
      />
      <div className="merchant-table-wrap is-polished-table is-inventory-table">
        <table className="merchant-table">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Product</th>
              <th scope="col">Movement</th>
              <th scope="col">Change</th>
              <th scope="col">Before → after</th>
              <th scope="col">Reason</th>
              <th scope="col">Recorded by</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((movement) => (
              <tr key={movement.id}>
                <td>{dateFormat.format(movement.createdAt)}</td>
                <td>{movement.productName}</td>
                <td>{movement.type.replaceAll("_", " ")}</td>
                <td>
                  {movement.quantityChange > 0 ? "+" : ""}
                  {numberFormat.format(movement.quantityChange)}
                </td>
                <td>
                  {numberFormat.format(movement.quantityBefore)} →{" "}
                  {numberFormat.format(movement.quantityAfter)}
                </td>
                <td>{movement.reason}</td>
                <td>
                  {movement.actor ? (
                    <>
                      <strong>{movement.actor.name}</strong>
                      <small>{movement.actor.email}</small>
                    </>
                  ) : (
                    "System"
                  )}
                </td>
                <td>
                  {movement.orderId ? (
                    <Link
                      className="merchant-table-action"
                      href={`/merchant/orders/${encodeURIComponent(movement.orderId)}`}
                    >
                      View
                    </Link>
                  ) : (
                    <span className="merchant-list-note">Inventory record</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function MerchantInventoryPageHeader({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: "overview" | "all" | "low" | "out" | "adjustments" | "movements" | "alerts";
}) {
  const Icon = {
    overview: Boxes,
    all: Boxes,
    low: AlertTriangle,
    out: PackageX,
    adjustments: SlidersHorizontal,
    movements: History,
    alerts: AlertTriangle,
  }[icon];

  return (
    <div className="merchant-panel-heading">
      <div>
        <h2><Icon size={18} /> {title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

export function MerchantInventoryMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: "blue" | "red" | "green";
}) {
  return (
    <article className={`merchant-metric-card is-${tone}`}>
      <span className="merchant-metric-top">{label}</span>
      <strong>{numberFormat.format(value)}</strong>
      <small>{detail}</small>
    </article>
  );
}

export function MerchantMovementPagination({
  page,
  pageCount,
}: {
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav className="merchant-filter-tabs" aria-label="Stock movement pages">
      {page > 1 ? (
        <Link href={`/merchant/inventory/movements?page=${page - 1}`}>
          <ArrowLeft size={15} /> Previous
        </Link>
      ) : (
        <span>Previous</span>
      )}
      <span>Page {page} of {pageCount}</span>
      {page < pageCount ? (
        <Link href={`/merchant/inventory/movements?page=${page + 1}`}>
          Next <ArrowRight size={15} />
        </Link>
      ) : (
        <span>Next</span>
      )}
    </nav>
  );
}

export function MerchantInventoryQuickLinks() {
  return (
    <div className="merchant-metrics">
      <Link className="merchant-metric-card merchant-metric-card-link is-blue" href="/merchant/inventory/all">
        <span className="merchant-metric-top">All Inventory</span>
        <strong><Boxes size={22} /> Browse stock</strong>
        <small>View every product, threshold, and current quantity.</small>
      </Link>
      <Link className="merchant-metric-card merchant-metric-card-link is-red" href="/merchant/inventory/alerts">
        <span className="merchant-metric-top">Stock Alerts</span>
        <strong><AlertTriangle size={22} /> Review alerts</strong>
        <small>Find products at or below their alert threshold.</small>
      </Link>
      <Link className="merchant-metric-card merchant-metric-card-link is-green" href="/merchant/inventory/movements">
        <span className="merchant-metric-top">Movement History</span>
        <strong><History size={22} /> View activity</strong>
        <small>Audit stock changes from sales, returns, and manual actions.</small>
      </Link>
      <Link className="merchant-metric-card merchant-metric-card-link is-blue" href="/merchant/inventory/adjustments">
        <span className="merchant-metric-top">Stock Adjustments</span>
        <strong><PackageCheck size={22} /> Update quantities</strong>
        <small>Record a reason whenever stock is manually adjusted.</small>
      </Link>
    </div>
  );
}
