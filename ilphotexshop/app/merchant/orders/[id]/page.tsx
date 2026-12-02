import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Package } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import MerchantOrderWorkflowActions from "@/components/merchant/order-workflow-actions";
import {
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { getMerchantOrder } from "@/lib/data-access/merchant-dashboard";
import { getMerchantOrderPaymentStatus } from "@/lib/merchant-order-payment";

export const metadata: Metadata = {
  title: "Order details | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

export default function MerchantOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading order details…</div>}>
      <MerchantOrderDetailContent params={params} />
    </Suspense>
  );
}

async function MerchantOrderDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [actor, seller, { id }] = await Promise.all([
    requireMerchantWorkspacePermission("orders.view"),
    requireMerchantPageUser(),
    params,
  ]);
  const permissions = await getMerchantWorkspacePermissions(actor.id);
  const canManage = Boolean(permissions?.isOwner || permissions?.permissions.includes("orders.manage"));
  const order = await getMerchantOrder(seller, id, canManage);
  if (!order) notFound();
  const fulfillment = order.merchantFulfillments[0];
  const subOrder = order.merchantSubOrders[0];
  const fulfillmentStatus = fulfillment?.status ?? "pending";
  const paymentStatus = getMerchantOrderPaymentStatus({
    paymentMode: order.paymentMode,
    cashCollectedAt: order.cashCollectedAt,
    proofStatuses: order.paymentProofs.map((proof) => proof.status),
  });
  const canCancel =
    canManage &&
    order.status === "pending" &&
    !order.paymentProofs.some(
      (proof) => proof.status === "pending" || proof.status === "approved",
    );
  const sellerSubtotal = order.items.reduce(
    (sum, item) => sum + item.merchantLineTotal,
    0,
  );
  const recordFields = [
    { label: "Sub-order ID", value: subOrder?.id ?? order.id },
    { label: "Checkout order", value: order.id },
    { label: "Your fulfillment", value: fulfillmentStatus.replace(/_/g, " ") },
    { label: "Payment", value: paymentStatus.replace(/_/g, " ") },
    { label: "Placed", value: dateFormat.format(order.createdAt) },
    ...order.items.map((item, index) => ({
      label: `Your item ${index + 1}`,
      value: `${item.productName} · ${item.quantity} × ${numberFormat.format(item.merchantUnitPrice)} RWF · ${numberFormat.format(item.merchantLineTotal)} RWF`,
    })),
    {
      label: "Your items subtotal",
      value: `${numberFormat.format(sellerSubtotal)} RWF`,
    },
    ...(fulfillment?.carrier ? [{ label: "Carrier", value: fulfillment.carrier }] : []),
    ...(fulfillment?.trackingNumber
      ? [{ label: "Tracking number", value: fulfillment.trackingNumber }]
      : []),
    ...(canManage
      ? [
          { label: "Delivery recipient", value: order.deliveryName },
          { label: "Delivery phone", value: order.deliveryPhone },
          {
            label: order.fulfillmentMethod === "pickup" ? "Pickup location" : "Delivery address",
            value: order.fulfillmentMethod === "pickup"
              ? order.pickupLocation ?? "To be confirmed"
              : order.deliveryAddress,
          },
        ]
      : []),
  ];

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">
            <Link href="/merchant/orders">Orders</Link> / Order details
          </div>
          <h1>Sub-order #{(subOrder?.id ?? order.id).slice(-8).toUpperCase()}</h1>
          <p>Placed {dateFormat.format(order.createdAt)} UTC</p>
        </div>
        <span className={`merchant-status is-${fulfillmentStatus}`}>
          {fulfillmentStatus.replace(/_/g, " ")}
        </span>
      </div>
      <div className="merchant-info-banner" role="note">
        This sub-order belongs to checkout #{order.id.slice(-8).toUpperCase()}.
        Payment remains centralized while your shop manages its own items and fulfillment.
      </div>
      <div className="merchant-info-banner" role="status">
        Payment status: <strong>{paymentStatus.replace(/_/g, " ")}</strong>.
        Payment verification is managed centrally.
      </div>
      {canManage && <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div>
            <h2>Order workflow</h2>
            <p>Update fulfillment and tracking for only the items sold by your shop.</p>
          </div>
        </div>
        <MerchantOrderWorkflowActions
          canCancel={canCancel}
          orderId={order.id}
          status={fulfillmentStatus}
        />
        {canManage && (
          <div className="merchant-order-delivery-details">
            <h3>Delivery information</h3>
            <dl>
              <div><dt>Recipient</dt><dd>{order.deliveryName}</dd></div>
              <div><dt>Phone</dt><dd><a href={`tel:${order.deliveryPhone}`}>{order.deliveryPhone}</a></dd></div>
              {order.fulfillmentMethod === "delivery" ? (
                <div><dt>Address</dt><dd>{order.deliveryAddress}</dd></div>
              ) : (
                <div><dt>Pickup location</dt><dd>{order.pickupLocation ?? "To be confirmed"}</dd></div>
              )}
            </dl>
            {!canCancel && fulfillmentStatus === "pending" && order.status === "pending" && (
              <p className="merchant-list-note">
                Cancellation is unavailable while a payment receipt is pending review or approved. If no receipt is pending, contact support.
              </p>
            )}
          </div>
        )}
      </section>}
      {fulfillment && (fulfillment.carrier || fulfillment.notes) && (
        <section className="merchant-panel merchant-dashboard-section">
          <div className="merchant-panel-heading">
            <div>
              <h2>Shipment tracking</h2>
              <p>Current delivery details for your shop&apos;s items.</p>
            </div>
          </div>
          <dl>
            {fulfillment.carrier && <div><dt>Carrier</dt><dd>{fulfillment.carrier}</dd></div>}
            {fulfillment.trackingNumber && <div><dt>Tracking number</dt><dd><code>{fulfillment.trackingNumber}</code></dd></div>}
            {fulfillment.shippedAt && <div><dt>Shipped</dt><dd>{dateFormat.format(fulfillment.shippedAt)} UTC</dd></div>}
            {fulfillment.deliveredAt && <div><dt>Delivered</dt><dd>{dateFormat.format(fulfillment.deliveredAt)} UTC</dd></div>}
            {fulfillment.notes && <div><dt>Update</dt><dd>{fulfillment.notes}</dd></div>}
          </dl>
        </section>
      )}
      {fulfillment && (
        <section className="merchant-panel merchant-dashboard-section">
          <div className="merchant-panel-heading">
            <div>
              <h2>Order timeline</h2>
              <p>Fulfillment updates for your shop&apos;s items.</p>
            </div>
          </div>
          {fulfillment.events.length ? (
            <ol className="merchant-order-timeline">
              {fulfillment.events.map((event) => (
                <li key={event.id}>
                  <span className="merchant-order-timeline-dot" aria-hidden="true" />
                  <div>
                    <strong>
                      {event.eventType === "existing_status_imported"
                        ? "Current status at timeline launch"
                        : event.eventType.replace(/_/g, " ")}
                    </strong>
                    <span>
                      {dateFormat.format(event.createdAt)} UTC
                      {" · "}
                      {event.actor?.name ?? "System"}
                    </span>
                    {event.note && <p>{event.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="merchant-list-note">
              No fulfillment history is available for this order yet.
            </p>
          )}
        </section>
      )}
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div>
            <h2><Package aria-hidden="true" size={18} /> Items from your shop</h2>
            <p>{order.items.reduce((sum, item) => sum + item.quantity, 0)} units</p>
          </div>
        </div>
        <div className="merchant-table-wrap">
          <table className="merchant-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Quantity</th>
                <th scope="col">Unit price</th>
                <th scope="col">Line subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="merchant-product-cell">
                      {item.productImage && (
                        <Image
                          alt=""
                          className="merchant-product-thumb"
                          height={44}
                          src={item.productImage}
                          unoptimized
                          width={44}
                        />
                      )}
                      <strong>{item.productName}</strong>
                    </div>
                  </td>
                  <td>{numberFormat.format(item.quantity)}</td>
                  <td>{numberFormat.format(item.merchantUnitPrice)} RWF</td>
                  <td>{numberFormat.format(item.merchantLineTotal)} RWF</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={3} scope="row">Your items subtotal</th>
                <td>{numberFormat.format(sellerSubtotal)} RWF</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="merchant-list-note">
          This is the subtotal for your shop&apos;s items, not the full order total
          or a payment/payout amount.
        </p>
      </section>
      <section className="merchant-panel merchant-record-export-panel">
        <header className="merchant-record-brand">
          <Image
            alt=""
            height={44}
            src="/ilphotox-shop-logo.png"
            width={44}
          />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Merchant · Order record</span>
          </div>
        </header>
        <div className="merchant-panel-heading">
          <div>
            <h2>Order record</h2>
            <p>Download or share a PDF containing only your shop&apos;s order items.</p>
          </div>
        </div>
        <SuperAdminRecordActions
          fields={recordFields}
          recordId={order.id}
          title={`Order ${order.id.slice(-8).toUpperCase()}`}
        />
      </section>
      <Link className="merchant-back-link" href="/merchant/orders">
        <ChevronLeft size={16} /> Back to orders
      </Link>
    </div>
  );
}
