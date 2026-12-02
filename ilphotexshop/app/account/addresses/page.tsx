import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import AddressManager from "@/components/customer/address-manager";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getCustomerAddresses } from "@/lib/data-access/customer-addresses";

export const metadata: Metadata = {
  title: "My addresses | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default function CustomerAddressesPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading addresses…</div>}>
      <CustomerAddressesContent />
    </Suspense>
  );
}

async function CustomerAddressesContent() {
  await connection();
  const customer = await requireCustomerPageUser("/account/addresses");
  const addresses = await getCustomerAddresses(customer);
  return (
    <CustomerPortalLayout active="addresses">
      <div className="customer-orders-page customer-addresses-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Addresses</span>
            <h1>My Addresses</h1>
            <p>Manage the locations used for delivery and checkout.</p>
          </div>
        </div>
        <section aria-label="Address summary" className="customer-payment-stats">
          <article className="customer-payment-stat-card is-blue">
            <span className="customer-payment-stat-icon is-blue">A</span>
            <div className="customer-payment-stat-copy">
              <small>Saved addresses</small>
              <strong>{addresses.length}</strong>
              <span>Home, work, and other locations</span>
            </div>
          </article>
        </section>
        <AddressManager addresses={addresses} />
      </div>
    </CustomerPortalLayout>
  );
}
