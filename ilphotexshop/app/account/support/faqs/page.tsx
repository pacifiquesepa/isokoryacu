import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { requireCustomerPageUser } from "@/lib/authorization";

export const metadata: Metadata = { title: "Support FAQs | ILPhotoX Shop" };

const faqs = [
  ["How do I track my order?", "Open My Orders, select the order, and review the delivered, shipped, processing, and payment timeline."],
  ["How do I cancel or return an order?", "Open the order and use the available cancellation or return action only when platform policy allows it."],
  ["How do I upload a payment receipt?", "Open the order, choose payment receipt submission, and upload a clear JPEG, PNG, or PDF document."],
  ["How do I update my delivery address?", "Open Account → Addresses to add or edit a saved Rwanda address and set a default location."],
  ["How do I contact a merchant?", "Use the order's merchant message action or open Messages for an existing merchant conversation."],
];

export default async function CustomerSupportFaqsPage() {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading FAQs…</div>}>
      <CustomerSupportFaqsContent />
    </Suspense>
  );
}

async function CustomerSupportFaqsContent() {
  await connection();
  await requireCustomerPageUser("/account/support/faqs");
  return (
    <CustomerPortalLayout active="support">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Help &amp; Support / FAQs</span>
            <h1>Frequently Asked Questions</h1>
            <p>Quick answers for the most common customer tasks.</p>
          </div>
          <Link className="customer-orders-back" href="/account/support">My tickets</Link>
        </div>
        <section className="customer-account-card customer-support-faq-list">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </div>
    </CustomerPortalLayout>
  );
}
