import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowUpRight } from "lucide-react";
import { ProductStockMovementType } from "@prisma/client";
import {
  MerchantInventoryNavigation,
  MerchantInventoryPageHeader,
  MerchantInventoryStockTable,
  MerchantMovementPagination,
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
  title: "Inventory | Merchant portal",
};

const viewDetails = {
  all: {
    title: "All Inventory",
    description: "Review every product, its stock quantity, and its effective alert threshold.",
    icon: "all",
  },
  "low-stock": {
    title: "Low Stock",
    description: "Products with stock remaining at or below their configured threshold.",
    icon: "low",
  },
  "out-of-stock": {
    title: "Out of Stock",
    description: "Products with no sellable units remaining.",
    icon: "out",
  },
  adjustments: {
    title: "Stock Adjustments",
    description: "Set a product's current quantity and record a reason for each manual change.",
    icon: "adjustments",
  },
  movements: {
    title: "Stock Movement History",
    description: "Auditable stock changes from opening balances, sales, reversals, and adjustments.",
    icon: "movements",
  },
  alerts: {
    title: "Stock Alerts",
    description: "Products at or below their alert threshold. Notifications are generated when stock crosses the threshold.",
    icon: "alerts",
  },
} as const;

type InventoryView = keyof typeof viewDetails;

function isInventoryView(view: string): view is InventoryView {
  return Object.prototype.hasOwnProperty.call(viewDetails, view);
}

export default async function MerchantInventoryViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { view } = await params;
  if (!isInventoryView(view)) notFound();
  await requireMerchantWorkspacePermission("inventory.manage");
  return (
    <Suspense fallback={<div className="merchant-loading">Loading inventory…</div>}>
      <MerchantInventoryView view={view} searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantInventoryView({
  view,
  searchParams,
}: {
  view: InventoryView;
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const [{ page: pageParam }, merchant] = await Promise.all([
    searchParams,
    requireMerchantPageUser(),
  ]);
  const pageNumber = Number(pageParam);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const details = viewDetails[view];

  if (view === "movements") {
    const result = await getMerchantStockMovements(merchant, { page });
    return (
      <div className="merchant-page">
        <PageHeading title={details.title} description={details.description} />
        <section className="merchant-panel">
          <MerchantInventoryNavigation active={view} />
        </section>
        <section className="merchant-panel merchant-dashboard-section">
          <MerchantInventoryPageHeader
            description={`${result.total} recorded stock movement${result.total === 1 ? "" : "s"}.`}
            icon={details.icon}
            title={details.title}
          />
          <MerchantStockMovementTable movements={result.movements} />
          <MerchantMovementPagination page={result.page} pageCount={result.pageCount} />
        </section>
      </div>
    );
  }

  const products = await getMerchantInventory(merchant);
  if (view === "adjustments") {
    const adjustments = await getMerchantStockMovements(merchant, {
      limit: 50,
      type: ProductStockMovementType.adjustment,
    });
    return (
      <div className="merchant-page">
        <PageHeading title={details.title} description={details.description} />
        <section className="merchant-panel">
          <MerchantInventoryNavigation active={view} />
        </section>
        <section className="merchant-panel merchant-dashboard-section">
          <MerchantInventoryPageHeader
            description="Choose a new on-hand quantity. The difference and reason are recorded in movement history."
            icon={details.icon}
            title="Adjust product quantities"
          />
          <MerchantInventoryStockTable products={products} showAdjustments />
        </section>
        <section className="merchant-panel merchant-dashboard-section">
          <MerchantInventoryPageHeader
            description="The latest 50 manual adjustments."
            icon="movements"
            title="Recent adjustments"
          />
          <MerchantStockMovementTable movements={adjustments.movements} />
          <Link className="merchant-primary-action" href="/merchant/inventory/movements">
            Full movement history <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
    );
  }

  const filteredProducts =
    view === "all"
      ? products
      : view === "low-stock"
        ? products.filter((product) => product.isLowStock && product.stockQuantity > 0)
        : view === "out-of-stock"
          ? products.filter((product) => product.stockQuantity === 0)
          : products.filter((product) => product.isLowStock);

  return (
    <div className="merchant-page">
      <PageHeading title={details.title} description={details.description} />
      <section className="merchant-panel">
        <MerchantInventoryNavigation active={view} />
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <MerchantInventoryPageHeader
          description={`${filteredProducts.length} product${filteredProducts.length === 1 ? "" : "s"} in this view.`}
          icon={details.icon}
          title={details.title}
        />
        <MerchantInventoryStockTable products={filteredProducts} />
        {view === "alerts" && filteredProducts.length > 0 && (
          <div className="merchant-info-banner is-warning" role="status">
            Low-stock notifications are sent when a product first crosses its threshold.
            Current alerts remain here until the product is restocked above its threshold.
          </div>
        )}
      </section>
    </div>
  );
}

function PageHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="merchant-page-heading">
      <div>
        <div className="merchant-breadcrumb">
          <Link href="/merchant/inventory">Workspace / Inventory</Link>
        </div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}
