import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MerchantFulfillmentStatus } from "@prisma/client";
import { ClipboardList, Eye, ShoppingBag } from "lucide-react";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import {
  getMerchantOrders,
  type MerchantOrderFilter,
} from "@/lib/data-access/merchant-dashboard";
import { getMerchantOrderPaymentStatus } from "@/lib/merchant-order-payment";
import MerchantLoadingState from "@/components/merchant/loading-state";

export const metadata: Metadata = {
  title: "My orders | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MerchantOrdersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantOrdersPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantOrdersPageContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireMerchantWorkspacePermission("orders.view");
  return <MerchantOrdersContent searchParams={searchParams} />;
}

async function MerchantOrdersContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [seller, params] = await Promise.all([
    requireMerchantPageUser(),
    searchParams,
  ]);
  const requestedStatus = typeof params.status === "string" ? params.status : "";
  const filterValues = [
    "new",
    "pending_confirmation",
    "payment_verified",
    "completed",
    ...Object.values(MerchantFulfillmentStatus),
  ];
  const selectedFilter = filterValues.includes(requestedStatus)
    ? (requestedStatus as MerchantOrderFilter)
    : undefined;
  const result = await getMerchantOrders(seller, selectedFilter);
  const filters = [
    { label: "All orders", value: "", count: result.total },
    { label: "New orders", value: "new", count: result.newOrders },
    { label: "Pending confirmation", value: "pending_confirmation", count: result.pending },
    { label: "Payment verified", value: "payment_verified", count: result.paymentVerified },
    { label: "Confirmed", value: MerchantFulfillmentStatus.confirmed, count: result.confirmed },
    { label: "Processing", value: MerchantFulfillmentStatus.processing, count: result.processing },
    { label: "Ready for delivery", value: MerchantFulfillmentStatus.ready_for_delivery, count: result.readyForDelivery },
    { label: "Shipped", value: MerchantFulfillmentStatus.shipped, count: result.shipped },
    { label: "Delivered", value: MerchantFulfillmentStatus.delivered, count: result.delivered },
    { label: "Completed", value: "completed", count: result.completed },
    { label: "Cancelled", value: MerchantFulfillmentStatus.cancelled, count: result.cancelled },
  ];

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Orders</div>
          <h1>My orders</h1>
          <p>See only the items in marketplace orders that belong to your shop.</p>
        </div>
      </div>
      <div className="merchant-info-banner" role="note">
        <ClipboardList aria-hidden="true" size={17} />
        Each shop manages the fulfillment status and shipment tracking for its own items.
        Overall delivery completes after all participating shops mark their items delivered.
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        <nav aria-label="Filter orders" className="merchant-filter-tabs">
          {filters.map((filter) => (
            <Link
              aria-current={(selectedFilter ?? "") === filter.value ? "page" : undefined}
              className={(selectedFilter ?? "") === filter.value ? "is-active" : ""}
              href={
                filter.value
                  ? `/merchant/orders?status=${filter.value}`
                  : "/merchant/orders"
              }
              key={filter.label}
            >
              {filter.label}<span>{numberFormat.format(filter.count)}</span>
            </Link>
          ))}
        </nav>
        {result.orders.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Your items</th>
                  <th scope="col">Your subtotal</th>
                  <th scope="col">Status</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Placed</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {result.orders.map((order) => {
                  const sellerSubtotal = order.items.reduce(
                    (sum, item) => sum + item.merchantLineTotal,
                    0,
                  );
                  const fulfillmentStatus =
                    order.merchantFulfillments[0]?.status ?? "pending";
                  const paymentStatus = getMerchantOrderPaymentStatus({
                    paymentMode: order.paymentMode,
                    cashCollectedAt: order.cashCollectedAt,
                    proofStatuses: order.paymentProofs.map((proof) => proof.status),
                  });
                  const subOrderId =
                    order.merchantSubOrders[0]?.id ?? order.id;
                  return (
                    <tr key={order.id}>
                      <td><strong>#{subOrderId.slice(-8).toUpperCase()}</strong></td>
                      <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                      <td>{numberFormat.format(sellerSubtotal)} RWF</td>
                      <td>
                        <span className={`merchant-status is-${fulfillmentStatus}`}>
                          {(order.status === "fulfilled" ? "completed" : fulfillmentStatus).replace(/_/g, " ")}
                        </span>
                      </td>
                      <td><span className={`merchant-status is-${paymentStatus}`}>{paymentStatus.replace(/_/g, " ")}</span></td>
                      <td>{dateFormat.format(order.createdAt)}</td>
                      <td>
                        <Link
                          aria-label={`View sub-order ${subOrderId}`}
                          className="merchant-table-action"
                          href={`/merchant/orders/${encodeURIComponent(order.id)}`}
                        >
                          <Eye aria-hidden="true" size={15} /> View order
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">
            <ShoppingBag aria-hidden="true" size={28} />
            <strong>No matching orders</strong>
            <span>Marketplace orders containing your products will appear here.</span>
          </div>
        )}
        {result.orders.length === 100 && result.total > 100 && (
          <p className="merchant-list-note">
            Showing up to the 100 most recent orders.
          </p>
        )}
      </section>
    </div>
  );
}
