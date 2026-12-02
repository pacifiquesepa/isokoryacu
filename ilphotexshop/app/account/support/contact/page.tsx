import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Phone, Mail, Clock3 } from "lucide-react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { requireCustomerPageUser } from "@/lib/authorization";
import { getSupportSystemSettings } from "@/lib/data-access/super-admin-settings";

export const metadata: Metadata = { title: "Contact support | ILPhotoX Shop" };

export default async function CustomerSupportContactPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading support contacts…</div>}>
      <CustomerSupportContactContent />
    </Suspense>
  );
}

async function CustomerSupportContactContent() {
  await connection();
  await requireCustomerPageUser("/account/support/contact");
  const support = await getSupportSystemSettings();
  return (
    <CustomerPortalLayout active="support">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Help &amp; Support / Contact</span>
            <h1>Contact Support</h1>
            <p>These details come from current platform settings.</p>
          </div>
          <Link className="customer-orders-back" href="/account/support/new">Create ticket</Link>
        </div>
        <section className="customer-support-contact-grid">
          <article className="customer-account-card">
            <Phone size={20} />
            <h2>Support phone</h2>
            <a href={`tel:${support.supportPhone}`}>{support.supportPhone}</a>
          </article>
          <article className="customer-account-card">
            <Mail size={20} />
            <h2>Support email</h2>
            <a href={`mailto:${support.supportEmail}`}>{support.supportEmail}</a>
          </article>
          <article className="customer-account-card">
            <Clock3 size={20} />
            <h2>Support hours</h2>
            <p>{support.supportHours}</p>
          </article>
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
