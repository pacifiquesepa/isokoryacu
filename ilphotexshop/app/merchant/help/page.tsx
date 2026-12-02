import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import { getSupportSystemSettings } from "@/lib/data-access/super-admin-settings";
import MerchantLoadingState from "@/components/merchant/loading-state";

export const metadata: Metadata = { title: "Help & Support | Merchant portal" };

const merchantFaqs = [
  {
    question: "How do I add a product and publish it?",
    answer: (
      <>
        Use <Link href="/merchant/products/new">Add product</Link>. Saving as a
        draft keeps the listing private. Review and scheduled listings stay
        hidden until approved; scheduled listings also wait for their publish
        time.
      </>
    ),
  },
  {
    question: "Why can't customers see one of my products?",
    answer: (
      <>
        Draft, pending, rejected, hidden, and future-scheduled listings are not
        publicly available. Check the listing status in{" "}
        <Link href="/merchant/products">My products</Link>, then update or
        resubmit it if needed.
      </>
    ),
  },
  {
    question: "Which orders can I manage?",
    answer: (
      <>
        The <Link href="/merchant/orders">Orders</Link> page shows only items
        belonging to your shop. Open an order to update its allowed fulfillment
        status and shipment tracking.
      </>
    ),
  },
  {
    question: "When can I request a payout?",
    answer: (
      <>
        An order&apos;s earnings become eligible after fulfillment and verified
        payment. Open refunds temporarily hold payout eligibility. Set up a
        verified payout account and submit requests from{" "}
        <Link href="/merchant/finance">Finance</Link>.
      </>
    ),
  },
  {
    question: "How do new and repeat customers work?",
    answer: (
      <>
        <Link href="/merchant/customers?segment=new">New customers</Link> have
        one non-cancelled order and made their first purchase in the last 30
        days. <Link href="/merchant/customers?segment=repeat">Repeat customers</Link>
        have at least two non-cancelled orders. Each customer row links to their
        purchase history and reviews.
      </>
    ),
  },
  {
    question: "Where do I check shop verification?",
    answer: (
      <>
        Open <Link href="/merchant/shop">My Shop</Link> to see the verification
        status and any review reason. If your business name or address changes,
        updated business documents may be required.
      </>
    ),
  },
  {
    question: "How do I check or update stock?",
    answer: (
      <>
        Use <Link href="/merchant/inventory">Inventory</Link> for stock levels,
        adjustments, alerts, and movement history. Product stock can also be
        updated from the product form.
      </>
    ),
  },
  {
    question: "How do I get help from the support team?",
    answer: (
      <>
        Create a request from{" "}
        <Link href="/merchant/support">Support Tickets</Link>, or contact the
        team using the phone and email shown below. Those contact details come
        from platform settings and cannot be changed here.
      </>
    ),
  },
];

export default function MerchantHelpPage() {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantHelpContent />
    </Suspense>
  );
}

async function MerchantHelpContent() {
  await requireMerchantWorkspacePermission("support.manage");
  const support = await getSupportSystemSettings();
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading"><div><div className="merchant-breadcrumb">Workspace / Help & Support</div><h1>Help & Support</h1><p>Merchant documentation and support resources.</p></div></div>
      <section className="merchant-panel merchant-dashboard-section" id="documentation">
        <div className="merchant-panel-heading"><div><h2><LifeBuoy size={18} /> Common merchant help</h2></div></div>
        <div className="merchant-help-grid">
          <article><h3>Products</h3><p>Add accurate listings, save drafts, request review, schedule publication and manage inventory.</p><Link className="merchant-panel-link" href="/merchant/products">Open products</Link></article>
          <article><h3>Orders</h3><p>Review only orders containing your products and update permitted fulfillment statuses.</p><Link className="merchant-panel-link" href="/merchant/orders">Open orders</Link></article>
          <article><h3>Finance</h3><p>Review eligible earnings and submit payout requests through verified payout accounts.</p><Link className="merchant-panel-link" href="/merchant/finance">Open finance</Link></article>
          <article><h3>Support</h3><p>Review support tickets and scoped customer conversations from the Messages section.</p><Link className="merchant-panel-link" href="/merchant/support">Open tickets</Link></article>
        </div>
      </section>
      <section aria-labelledby="merchant-faq-heading" className="merchant-panel merchant-faq-panel" id="frequently-asked-questions">
        <div className="merchant-panel-heading">
          <h2 id="merchant-faq-heading">Frequently Asked Questions</h2>
        </div>
        <div className="merchant-faq-list">
          {merchantFaqs.map((faq) => (
            <details className="merchant-faq-item" key={faq.question}>
              <summary>{faq.question}</summary>
              <div className="merchant-faq-answer">
                <p>{faq.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </section>
      <section className="merchant-info-banner" id="contact-support" role="note">
        <div id="support-phone">Support phone: <a href={`tel:${support.supportPhone}`}>{support.supportPhone}</a></div>
        <div id="support-email">Support email: <a href={`mailto:${support.supportEmail}`}>{support.supportEmail}</a></div>
        <div>Working hours: {support.supportHours}</div>
        <Link className="merchant-panel-link" href="/merchant/support">Open my support tickets</Link>
      </section>
    </div>
  );
}
