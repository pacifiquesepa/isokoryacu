import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";
import {
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { getMerchantProduct } from "@/lib/data-access/merchant-dashboard";
import { getCurrencySystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = {
  title: "Product details | Merchant portal",
};

const numberFormat = new Intl.NumberFormat("en-RW");
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export default function MerchantProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="merchant-loading">Loading product details…</div>}>
      <MerchantProductDetailContent params={params} />
    </Suspense>
  );
}

async function MerchantProductDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [actor, seller, { id }] = await Promise.all([
    requireMerchantWorkspacePermission("products.view"),
    requireMerchantPageUser(),
    params,
  ]);
  const permissions = await getMerchantWorkspacePermissions(actor.id);
  const canManage = Boolean(permissions?.isOwner || permissions?.permissions.includes("products.manage"));
  const [product, currencySettings] = await Promise.all([
    getMerchantProduct(seller, id),
    getCurrencySystemSettings(),
  ]);
  if (!product) notFound();
  const priceFormat = new Intl.NumberFormat("en-RW", {
    style: "currency",
    currency: currencySettings.currency,
    minimumFractionDigits: currencySettings.decimalPlaces,
    maximumFractionDigits: currencySettings.decimalPlaces,
  });

  const fields = [
    { label: "Product ID", value: product.id },
    { label: "SKU", value: product.sku ?? "Not provided" },
    { label: "Brand", value: product.brand ?? "Not provided" },
    { label: "Name", value: product.name },
    { label: "Kinyarwanda name", value: product.nameRw ?? "Not provided" },
    { label: "French name", value: product.nameFr ?? "Not provided" },
    { label: "Category", value: product.categoryInfo.name },
    { label: "Subcategory", value: product.subcategory?.name ?? "Not provided" },
    { label: "Description", value: product.description ?? "Not provided" },
    { label: "Condition", value: product.condition === "used" ? "Used" : "New" },
    { label: "Warranty", value: product.warranty ?? "Not provided" },
    {
      label: "Specifications",
      value: product.specifications?.length
        ? product.specifications.map(({ name, value }) => `${name}: ${value}`).join("; ")
        : "Not provided",
    },
    { label: "Return policy", value: product.returnPolicy ?? "Not provided" },
    { label: "Delivery information", value: product.deliveryInformation ?? "Not provided" },
    {
      label: "Price",
      value:
        product.minimumPrice !== null && product.maximumPrice !== null
          ? `Quote only · ${priceFormat.format(product.minimumPrice)}–${priceFormat.format(product.maximumPrice)}`
          : priceFormat.format(product.price),
    },
    {
      label: "Previous price",
      value: product.previousPrice
        ? priceFormat.format(product.previousPrice)
        : "Not discounted",
    },
    { label: "Shop location", value: product.location },
    { label: "Stock", value: numberFormat.format(product.stockQuantity) },
    {
      label: "Storefront status",
      value: product.archivedAt
        ? "Archived"
        : product.isPublished
        ? "Published"
        : product.moderationStatus === "pending"
          ? "Pending review"
          : product.moderationStatus === "scheduled"
            ? "Scheduled"
            : product.moderationStatus === "rejected"
              ? "Rejected"
              : product.moderationStatus === "hidden"
                ? "Hidden"
                : "Draft",
    },
    {
      label: "Scheduled publication",
      value: product.scheduledAt
        ? `${new Intl.DateTimeFormat("en-RW", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: product.scheduledTimezone ?? "UTC",
          }).format(product.scheduledAt)} (${product.scheduledTimezone ?? "UTC"})`
        : "Not scheduled",
    },
    {
      label: "Moderation feedback",
      value: product.moderationReason ?? "No moderation feedback",
    },
    { label: "Added", value: dateFormat.format(product.createdAt) },
  ];

  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">
            <Link href="/merchant/products">Products</Link> / Product details
          </div>
          <h1>{product.name}</h1>
          <p>Product record · {product.categoryInfo.name}</p>
        </div>
        {canManage && <div className="merchant-record-heading-actions">
          <Link
            className="merchant-primary-action"
            href={`/merchant/products/${encodeURIComponent(product.id)}/edit`}
          >
            Edit product
          </Link>
        </div>}
      </div>

      <article className="merchant-panel merchant-record-detail">
        <header className="merchant-record-brand">
          <Image
            alt=""
            height={42}
            src="/ilphotox-shop-logo.png"
            width={42}
          />
          <div>
            <strong>ILPhotoX Shop</strong>
            <span>Merchant · Product record</span>
          </div>
        </header>
        <div className="merchant-record-product">
          <div className="merchant-record-image-gallery">
            {product.uploadedImages.length ? (
              product.uploadedImages.map((image, index) => (
                <Image
                  alt={index === 0 ? product.name : `${product.name} photo ${index + 1}`}
                  className="merchant-record-product-image"
                  height={160}
                  key={image.id}
                  src={`/api/products/images/${image.id}`}
                  unoptimized
                  width={160}
                />
              ))
            ) : (
              <Image
                alt={product.name}
                className="merchant-record-product-image"
                height={160}
                src={product.image}
                unoptimized
                width={160}
              />
            )}
          </div>
          <span className={`merchant-status is-${product.isPublished ? "published" : "unpublished"}`}>
            {product.isPublished ? "Published" : "Unpublished"}
          </span>
        </div>
        <dl className="merchant-detail-list">
          {fields.map((field) => (
            <div key={field.label}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
        <div className="merchant-record-export">
          <h2>Product record</h2>
          <p>Download or share a PDF with the complete product details.</p>
          <SuperAdminRecordActions
            fields={fields}
            recordId={product.id}
            title={product.name}
          />
        </div>
      </article>
      <Link className="merchant-back-link" href="/merchant/products">
        <ChevronLeft size={16} /> Back to products
      </Link>
    </div>
  );
}
