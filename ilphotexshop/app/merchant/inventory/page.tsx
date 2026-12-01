import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, ArrowUpRight, Boxes } from "lucide-react";
import {
  MerchantInventoryMetric,
  MerchantInventoryNavigation,
  MerchantInventoryPageHeader,
  MerchantInventoryQuickLinks,
  MerchantStockMovementTable,
} from "@/components/merchant/inventory-pages";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import {
  getMerchantInventory,
  getMerchantStockMovements,
} from "@/lib/data-access/merchant-inventory";

export const metadata: Metadata = {
  title: "Stock Overview | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");

export default async function MerchantInventoryPage() {
  await requireMerchantWorkspacePermission("inventory.manage");
  return (
    <Suspense fallback={<div className="merchant-loading">Loading stock overview…</div>}>
      <MerchantInventoryOverview />
    </Suspense>
  );
}

async function MerchantInventoryOverview() {
  await connection();
  const merchant = await requireMerchantPageUser();
  const [products, recentMovements] = await Promise.all([
    getMerchantInventory(merchant),
    getMerchantStockMovements(merchant, { limit: 10 }),
  ]);
  const lowStock = products.filter((product) => product.isLowStock);
  const outOfStock = products.filter((product) => product.stockQuantity === 0);
  const totalUnits = products.reduce((total, product) => total + product.stockQuantity, 0);

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Inventory</div>
          <h1>Stock Overview</h1>
          <p>Monitor stock levels, low-stock thresholds, and recent inventory activity.</p>
        </div>
        <Link className="merchant-primary-action" href="/merchant/products/new">
          <Boxes size={17} /> Add product
        </Link>
      </div>

      <section className="merchant-panel">
        <MerchantInventoryNavigation active="overview" />
      </section>

      <section aria-label="Inventory summary" className="merchant-metrics">
        <MerchantInventoryMetric
          detail="Products owned by your shop"
          label="Products"
          tone="blue"
          value={products.length}
        />
        <MerchantInventoryMetric
          detail="Units currently on hand"
          label="Total units"
          tone="green"
          value={totalUnits}
        />
        <MerchantInventoryMetric
          detail="At or below their alert threshold"
          label="Low stock"
          tone="red"
          value={lowStock.length}
        />
        <MerchantInventoryMetric
          detail="Unavailable for new orders"
          label="Out of stock"
          tone="red"
          value={outOfStock.length}
        />
      </section>

      {lowStock.length > 0 && (
        <div className="merchant-info-banner is-warning" role="status">
          <AlertTriangle size={18} />
          {lowStock.length} product{lowStock.length === 1 ? "" : "s"} need restocking.
          <Link href="/merchant/inventory/alerts">
            Review stock alerts <ArrowUpRight size={14} />
          </Link>
        </div>
      )}

      <MerchantInventoryQuickLinks />

      <section className="merchant-panel merchant-dashboard-section">
        <MerchantInventoryPageHeader
          description="The latest 10 changes across your shop's inventory."
          icon="movements"
          title="Recent stock movements"
        />
        <MerchantStockMovementTable movements={recentMovements.movements} />
        {recentMovements.total > 0 && (
          <p>
            <Link className="merchant-panel-link" href="/merchant/inventory/movements">
              View all {numberFormat.format(recentMovements.total)} movements
              <ArrowUpRight size={14} />
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
