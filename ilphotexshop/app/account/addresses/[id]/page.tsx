import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import AddressManager from "@/components/customer/address-manager";
import { requireCustomerPageUser } from "@/lib/authorization";
import {
  getCustomerAddress,
  getCustomerAddresses,
} from "@/lib/data-access/customer-addresses";
import SuperAdminRecordActions from "@/components/super-admin/record-actions";

export const metadata: Metadata = {
  title: "Address details | ILPhotoX Shop",
};

export default function CustomerAddressDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading address…</div>}>
      <CustomerAddressDetailContent params={params} />
    </Suspense>
  );
}

async function CustomerAddressDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [customer, { id }] = await Promise.all([
    requireCustomerPageUser("/account/addresses"),
    params,
  ]);
  const [addresses, address] = await Promise.all([
    getCustomerAddresses(customer),
    getCustomerAddress(customer, id),
  ]);
  if (!address) notFound();
  const fields = [
    { label: "Address type", value: address.label },
    { label: "Full name", value: address.fullName },
    { label: "Phone", value: address.phone },
    { label: "Country", value: address.country },
    { label: "Province", value: address.province },
    { label: "District", value: address.district },
    { label: "Sector", value: address.sector },
    { label: "Cell", value: address.cell },
    { label: "Village", value: address.village },
    { label: "Street / house", value: address.streetAddress },
    { label: "Latitude", value: address.latitude?.toString() ?? "Not provided" },
    { label: "Longitude", value: address.longitude?.toString() ?? "Not provided" },
    { label: "Default", value: address.isDefault ? "Yes" : "No" },
  ];
  return (
    <CustomerPortalLayout active="addresses">
      <div className="customer-orders-page customer-addresses-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Addresses / Address details</span>
            <h1>{address.label[0].toUpperCase() + address.label.slice(1)} address</h1>
          </div>
          <Link className="customer-orders-back" href="/account/addresses">All addresses</Link>
        </div>
        <section className="customer-account-card">
          <AddressManager addresses={addresses} address={address} />
        </section>
        <section className="customer-account-card">
          <SuperAdminRecordActions
            fields={fields}
            recordId={address.id}
            title={`Address - ${address.fullName}`}
          />
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
