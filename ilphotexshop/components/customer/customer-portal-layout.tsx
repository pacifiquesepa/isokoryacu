"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  CreditCard,
  Bell,
  Heart,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Search,
  Settings2,
  ShieldCheck,
  Star,
  ShoppingBag,
  ShoppingCart,
  Store,
  UserRound,
  X,
  LifeBuoy,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

type CustomerPortalSection =
  | "account"
  | "orders"
  | "returns"
  | "cart"
  | "payments"
  | "reviews"
  | "wishlist"
  | "addresses"
  | "profile"
  | "messages"
  | "notifications"
  | "support"
  | "security"
  | "settings";

export default function CustomerPortalLayout({
  active,
  children,
}: {
  active: CustomerPortalSection;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);

  return (
    <div
      className={`customer-orders-shell customer-portal-shell${mobileOpen ? " is-mobile-open" : ""}`}
    >
      <header className="customer-orders-header customer-portal-header">
        <button
          aria-controls="customer-portal-sidebar"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          className="customer-portal-mobile-toggle"
          onClick={() => setMobileOpen((open) => !open)}
          type="button"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="customer-portal-page-label">
          <strong>Customer workspace</strong>
          <span>Overview and account activity</span>
        </div>
        <div className="customer-portal-header-actions">
          <form
            action="/"
            className="customer-portal-search"
            method="get"
            role="search"
            onSubmit={() => setMobileOpen(false)}
          >
            <Search aria-hidden="true" size={16} />
            <input
              aria-label="Search products"
              maxLength={100}
              name="search"
              placeholder="Search products"
              type="search"
            />
            <button aria-label="Submit product search" type="submit">
              <Search aria-hidden="true" size={16} />
            </button>
          </form>
          <Link
            aria-label="Search products"
            className="customer-portal-header-icon customer-portal-mobile-search"
            href="/#ibicuruzwa"
            onClick={() => setMobileOpen(false)}
            title="Search products"
          >
            <Search aria-hidden="true" size={18} />
          </Link>
          <Link
            aria-current={active === "notifications" ? "page" : undefined}
            aria-label="Notifications"
            className="customer-portal-header-icon"
            href="/account/notifications"
            onClick={() => setMobileOpen(false)}
            title="Notifications"
          >
            <Bell aria-hidden="true" size={18} />
          </Link>
          <Link
            aria-current={active === "messages" ? "page" : undefined}
            aria-label="Messages"
            className="customer-portal-header-icon"
            href="/account/messages"
            onClick={() => setMobileOpen(false)}
            title="Messages"
          >
            <MessageCircle aria-hidden="true" size={18} />
          </Link>
          <Link
            aria-current={active === "cart" ? "page" : undefined}
            aria-label="Shopping cart"
            className="customer-portal-header-icon"
            href="/account/cart"
            onClick={() => setMobileOpen(false)}
            title="Shopping cart"
          >
            <ShoppingCart aria-hidden="true" size={18} />
          </Link>
          <Link
            aria-current={active === "profile" ? "page" : undefined}
            aria-label="My profile"
            className="customer-portal-header-icon"
            href="/account/profile"
            onClick={() => setMobileOpen(false)}
            title="My profile"
          >
            <UserRound aria-hidden="true" size={18} />
          </Link>
          <Link
            className="customer-portal-shop-link"
            href="/"
            onClick={() => setMobileOpen(false)}
          >
            <ShoppingBag aria-hidden="true" size={16} />
            Continue shopping
            <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </header>

      <button
        aria-label="Close navigation"
        className="customer-portal-nav-backdrop"
        onClick={() => setMobileOpen(false)}
        type="button"
      />

      <div className="customer-portal-workspace">
        <aside
          className="customer-portal-sidebar"
          id="customer-portal-sidebar"
          aria-label="Customer navigation"
        >
          <Link
            aria-label="ILPhotoX Shop customer workspace"
            className="customer-portal-brand"
            href="/account"
            onClick={() => setMobileOpen(false)}
          >
            <Image
              alt=""
              height={40}
              src="/ilphotox-shop-logo.png"
              width={40}
            />
            <span>
              <strong>ILPhotoX Shop</strong>
              <small>CUSTOMER</small>
            </span>
          </Link>
          <nav aria-label="Customer account">
            <span className="customer-portal-sidebar-label">WORKSPACE</span>
            <Link
              aria-current={active === "account" ? "page" : undefined}
              className={`customer-portal-nav-link${active === "account" ? " is-active" : ""}`}
              href="/account"
              onClick={() => setMobileOpen(false)}
            >
              <LayoutDashboard aria-hidden="true" size={18} />
              <span>Overview</span>
            </Link>

            <span className="customer-portal-sidebar-label">OUR MARKET</span>
            <details className="customer-portal-nav-group">
              <summary>
                <Store aria-hidden="true" size={18} />
                <span>Our Market</span>
                <ChevronDown
                  aria-hidden="true"
                  className="customer-portal-chevron"
                  size={16}
                />
              </summary>
              <div className="customer-portal-subnav">
                <Link href="/#ibicuruzwa" onClick={() => setMobileOpen(false)}>
                  Browse Products
                </Link>
                <Link href="/#ibyiciro" onClick={() => setMobileOpen(false)}>
                  Categories
                </Link>
                <Link
                  href="/#market-featured-products"
                  onClick={() => setMobileOpen(false)}
                >
                  Featured Products
                </Link>
                <Link href="/#ibicuruzwa" onClick={() => setMobileOpen(false)}>
                  New Arrivals
                </Link>
                <Link
                  href="/?sort=rating#ibicuruzwa"
                  onClick={() => setMobileOpen(false)}
                >
                  Best Sellers
                </Link>
                <Link
                  href="/?deals=1#ibicuruzwa"
                  onClick={() => setMobileOpen(false)}
                >
                  Discounted Products
                </Link>
                <Link
                  href="/account/wishlist/recent"
                  onClick={() => setMobileOpen(false)}
                >
                  Recently Viewed
                </Link>
              </div>
            </details>

            <span className="customer-portal-sidebar-label">ORDERS &amp; PAYMENTS</span>
            <details
              className="customer-portal-nav-group"
              open={active === "orders" || active === "returns"}
            >
              <summary className={active === "orders" || active === "returns" ? "is-active" : ""}>
                <Package aria-hidden="true" size={18} />
                <span>Orders</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link
                  aria-current={active === "orders" ? "page" : undefined}
                  className={active === "orders" ? "is-active" : ""}
                  href="/orders"
                  onClick={() => setMobileOpen(false)}
                >
                  All orders
                </Link>
                <Link
                  href="/orders?status=pending"
                  onClick={() => setMobileOpen(false)}
                >
                  Awaiting confirmation
                </Link>
                <Link
                  href="/orders?status=processing"
                  onClick={() => setMobileOpen(false)}
                >
                  Being prepared
                </Link>
                <Link
                  href="/orders?status=shipped"
                  onClick={() => setMobileOpen(false)}
                >
                  On the way
                </Link>
                <Link
                  href="/orders?status=delivered"
                  onClick={() => setMobileOpen(false)}
                >
                  Delivered
                </Link>
                <Link
                  href="/orders?status=payment_verification"
                  onClick={() => setMobileOpen(false)}
                >
                  Payment Verification
                </Link>
                <Link
                  href="/orders?status=ready_for_delivery"
                  onClick={() => setMobileOpen(false)}
                >
                  Ready for Delivery
                </Link>
                <Link
                  aria-current={active === "returns" ? "page" : undefined}
                  className={active === "returns" ? "is-active" : ""}
                  href="/account/returns"
                  onClick={() => setMobileOpen(false)}
                >
                  Returns &amp; refunds
                </Link>
              </div>
            </details>

            <details
              className="customer-portal-nav-group"
              open={active === "cart"}
            >
              <summary className={active === "cart" ? "is-active" : ""}>
                <ShoppingBag aria-hidden="true" size={18} />
                <span>My Cart</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link href="/account/cart" onClick={() => setMobileOpen(false)}>
                  Shopping Cart
                </Link>
                <Link href="/account/cart/saved" onClick={() => setMobileOpen(false)}>
                  Saved for Later
                </Link>
              </div>
            </details>

            <details
              className="customer-portal-nav-group"
              open={active === "payments"}
            >
              <summary className={active === "payments" ? "is-active" : ""}>
                <CreditCard aria-hidden="true" size={18} />
                <span>Payments &amp; receipts</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link
                  aria-current={active === "payments" ? "page" : undefined}
                  className={active === "payments" ? "is-active" : ""}
                  href="/account/payments"
                  onClick={() => setMobileOpen(false)}
                >
                  All receipts
                </Link>
                <Link
                  href="/account/payments?status=pending"
                  onClick={() => setMobileOpen(false)}
                >
                  Pending review
                </Link>
                <Link
                  href="/account/payments?status=approved"
                  onClick={() => setMobileOpen(false)}
                >
                  Approved
                </Link>
                <Link
                  href="/account/payments?status=rejected"
                  onClick={() => setMobileOpen(false)}
                >
                  Needs attention
                </Link>
              </div>
            </details>

            <span className="customer-portal-sidebar-label">ACCOUNT</span>
            <details
              className="customer-portal-nav-group"
              open={active === "wishlist"}
            >
              <summary className={active === "wishlist" ? "is-active" : ""}>
                <Heart aria-hidden="true" size={18} />
                <span>Wishlist</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link
                  aria-current={active === "wishlist" ? "page" : undefined}
                  className={active === "wishlist" ? "is-active" : ""}
                  href="/account/wishlist"
                  onClick={() => setMobileOpen(false)}
                >
                  My Wishlist
                </Link>
                <Link href="/account/wishlist/saved" onClick={() => setMobileOpen(false)}>
                  Saved Products
                </Link>
                <Link href="/account/wishlist/recent" onClick={() => setMobileOpen(false)}>
                  Recently Viewed
                </Link>
              </div>
            </details>
            <Link
              aria-current={active === "addresses" ? "page" : undefined}
              className={`customer-portal-nav-link${active === "addresses" ? " is-active" : ""}`}
              href="/account/addresses"
              onClick={() => setMobileOpen(false)}
            >
              <MapPin aria-hidden="true" size={18} />
              <span>Addresses</span>
            </Link>
            <details
              className="customer-portal-nav-group"
              open={active === "reviews"}
            >
              <summary className={active === "reviews" ? "is-active" : ""}>
                <Star aria-hidden="true" size={18} />
                <span>Reviews &amp; Ratings</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link href="/account/reviews" onClick={() => setMobileOpen(false)}>
                  My Reviews
                </Link>
                <Link href="/orders?status=delivered" onClick={() => setMobileOpen(false)}>
                  Write a Review
                </Link>
              </div>
            </details>
            <Link
              aria-current={active === "profile" ? "page" : undefined}
              className={`customer-portal-nav-link${active === "profile" ? " is-active" : ""}`}
              href="/account/profile"
              onClick={() => setMobileOpen(false)}
            >
              <UserRound aria-hidden="true" size={18} />
              <span>Profile</span>
            </Link>
            <Link
              aria-current={active === "messages" ? "page" : undefined}
              className={`customer-portal-nav-link${active === "messages" ? " is-active" : ""}`}
              href="/account/messages"
              onClick={() => setMobileOpen(false)}
            >
              <MessageCircle aria-hidden="true" size={18} />
              <span>Messages</span>
            </Link>
            <details
              className="customer-portal-nav-group"
              open={active === "notifications"}
            >
              <summary className={active === "notifications" ? "is-active" : ""}>
                <Bell aria-hidden="true" size={18} />
                <span>Notifications</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link href="/account/notifications" onClick={() => setMobileOpen(false)}>
                  All Notifications
                </Link>
                <Link href="/account/notifications?category=order" onClick={() => setMobileOpen(false)}>
                  Order Updates
                </Link>
                <Link href="/account/notifications?category=promotion" onClick={() => setMobileOpen(false)}>
                  Promotions
                </Link>
              </div>
            </details>
            <Link
              aria-current={active === "settings" ? "page" : undefined}
              className={`customer-portal-nav-link${active === "settings" ? " is-active" : ""}`}
              href="/account/settings"
              onClick={() => setMobileOpen(false)}
            >
              <Settings2 aria-hidden="true" size={18} />
              <span>Settings</span>
            </Link>
            <Link
              aria-current={active === "security" ? "page" : undefined}
              className={`customer-portal-nav-link${active === "security" ? " is-active" : ""}`}
              href="/account/security"
              onClick={() => setMobileOpen(false)}
            >
              <ShieldCheck aria-hidden="true" size={18} />
              <span>Security</span>
            </Link>
            <details
              className="customer-portal-nav-group"
              open={active === "support"}
            >
              <summary className={active === "support" ? "is-active" : ""}>
                <LifeBuoy aria-hidden="true" size={18} />
                <span>Help &amp; Support</span>
                <ChevronDown aria-hidden="true" className="customer-portal-chevron" size={16} />
              </summary>
              <div className="customer-portal-subnav">
                <Link href="/account/support" onClick={() => setMobileOpen(false)}>My Support Tickets</Link>
                <Link href="/account/support/faqs" onClick={() => setMobileOpen(false)}>FAQs</Link>
                <Link href="/account/support/contact" onClick={() => setMobileOpen(false)}>Contact Support</Link>
                <Link href="/support/all-in-one" onClick={() => setMobileOpen(false)}>Live Chat</Link>
              </div>
            </details>
          </nav>
          <Link
            className="customer-portal-sidebar-shop"
            href="/"
            onClick={() => setMobileOpen(false)}
          >
            <ShoppingBag aria-hidden="true" size={17} />
            Shop products
            <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </aside>

        <main className="customer-orders-main customer-portal-content">
          {children}
        </main>
      </div>

      <footer className="customer-orders-footer">
        ILPhotoX Shop · Your shopping, orders, and account
      </footer>
    </div>
  );
}
