import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import CustomerSupportTicketCreate from "@/components/customer/customer-support-ticket-create";
import { requireCustomerPageUser } from "@/lib/authorization";

export const metadata: Metadata = { title: "Create support ticket | ILPhotoX Shop" };

export default function CustomerSupportCreatePage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading support form…</div>}>
      <CustomerSupportCreateContent />
    </Suspense>
  );
}

async function CustomerSupportCreateContent() {
  await connection();
  await requireCustomerPageUser("/account/support/new");
  return (
    <CustomerPortalLayout active="support">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Help &amp; Support / Create Ticket</span>
            <h1>Create Support Ticket</h1>
            <p>Send a request to Admin or Super Admin support.</p>
          </div>
          <Link className="customer-orders-back" href="/account/support">My tickets</Link>
        </div>
        <section className="customer-account-card">
          <CustomerSupportTicketCreate />
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
