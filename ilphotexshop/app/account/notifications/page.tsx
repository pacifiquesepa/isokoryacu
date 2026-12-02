import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, Heart, Package, Megaphone } from "lucide-react";
import { connection } from "next/server";
import CustomerPortalLayout from "@/components/customer/customer-portal-layout";
import { requireCustomerPageUser } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { getActiveAnnouncementsForUser } from "@/lib/data-access/super-admin-announcements";
import CustomerNotificationActions from "@/components/customer/notification-actions";
import { customerWishlistAlertTypes } from "@/lib/customer-wishlist-alerts";

export const metadata: Metadata = {
  title: "Notifications | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function CustomerNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<div className="customer-orders-loading">Loading notifications…</div>}>
      <CustomerNotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomerNotificationsContent({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string }>;
}) {
  await connection();
  const [customer, params] = await Promise.all([
    requireCustomerPageUser("/account/notifications"),
    searchParams,
  ]);
  const category =
    params.category === "order" ||
    params.category === "promotion" ||
    params.category === "wishlist"
      ? params.category
      : "all";
  const requestedPage = Number(params.page ?? "0");
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage >= 0
      ? Math.min(requestedPage, 1000)
      : 0;
  const orderPageSize = 50;
  const promotionPageSize = 10;
  const [notificationRows, promotionRows] = await Promise.all([
    category === "promotion"
      ? Promise.resolve([])
      : prisma.orderNotification.findMany({
          where: {
            customerId: customer.id,
            recipientType: "customer",
            channel: "in_app",
            ...(category === "order"
              ? { eventType: { notIn: [...customerWishlistAlertTypes] } }
              : category === "wishlist"
                ? { eventType: { in: [...customerWishlistAlertTypes] } }
                : {}),
          },
          select: {
            id: true,
            title: true,
            body: true,
            eventType: true,
            readAt: true,
            sentAt: true,
            createdAt: true,
            orderId: true,
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: page * orderPageSize,
          take: orderPageSize + 1,
        }),
    category === "order"
      ? Promise.resolve([])
      : getActiveAnnouncementsForUser(customer.id, {
          skip: page * promotionPageSize,
          take: promotionPageSize + 1,
        }),
  ]);
  const hasMoreNotifications = notificationRows.length > orderPageSize;
  const hasMorePromotions = promotionRows.length > promotionPageSize;
  const visibleNotifications = notificationRows.slice(0, orderPageSize);
  const isWishlistNotification = (eventType: string) =>
    customerWishlistAlertTypes.some((type) => type === eventType);
  const orderNotifications = visibleNotifications.filter(
    (notification) => !isWishlistNotification(notification.eventType),
  );
  const wishlistNotifications = visibleNotifications.filter(
    (notification) => isWishlistNotification(notification.eventType),
  );
  const announcements = promotionRows.slice(0, promotionPageSize);
  const totalUnread =
    orderNotifications.filter((notification) => !notification.readAt).length +
    wishlistNotifications.filter((notification) => !notification.readAt).length +
    announcements.length;
  const hasNextPage = hasMoreNotifications || hasMorePromotions;

  function getPageHref(nextPage: number) {
    const query = new URLSearchParams();
    if (category !== "all") query.set("category", category);
    if (nextPage > 0) query.set("page", String(nextPage));
    const search = query.toString();
    return search ? `/account/notifications?${search}` : "/account/notifications";
  }

  return (
    <CustomerPortalLayout active="notifications">
      <div className="customer-orders-page">
        <div className="customer-orders-heading">
          <div>
            <span className="customer-orders-breadcrumb">Account / Notifications</span>
            <h1>Notifications</h1>
            <p>Order updates, wishlist alerts, and promotions relevant to your account.</p>
          </div>
        </div>

        <nav aria-label="Notification categories" className="customer-orders-filters">
          <Link aria-current={category === "all" ? "page" : undefined} className={category === "all" ? "is-active" : ""} href="/account/notifications">
            All Notifications
          </Link>
          <Link aria-current={category === "order" ? "page" : undefined} className={category === "order" ? "is-active" : ""} href="/account/notifications?category=order">
            Order Updates
          </Link>
          <Link aria-current={category === "wishlist" ? "page" : undefined} className={category === "wishlist" ? "is-active" : ""} href="/account/notifications?category=wishlist">
            Wishlist Alerts
          </Link>
          <Link aria-current={category === "promotion" ? "page" : undefined} className={category === "promotion" ? "is-active" : ""} href="/account/notifications?category=promotion">
            Promotions
          </Link>
        </nav>

        <section aria-label="Notification summary" className="customer-payment-stats customer-notification-stats">
          <article className="customer-payment-stat-card is-blue">
            <span className="customer-payment-stat-icon is-blue"><Bell size={18} /></span>
            <div className="customer-payment-stat-copy">
              <small>Unread / current</small>
              <strong>{totalUnread}</strong>
              <span>On this page</span>
            </div>
          </article>
          <article className="customer-payment-stat-card is-yellow">
            <span className="customer-payment-stat-icon is-amber"><Package size={18} /></span>
            <div className="customer-payment-stat-copy">
              <small>Order updates</small>
              <strong>{orderNotifications.length}</strong>
              <span>On this page</span>
            </div>
          </article>
          <article className="customer-payment-stat-card is-blue">
            <span className="customer-payment-stat-icon is-blue"><Heart size={18} /></span>
            <div className="customer-payment-stat-copy">
              <small>Wishlist alerts</small>
              <strong>{wishlistNotifications.length}</strong>
              <span>On this page</span>
            </div>
          </article>
          <article className="customer-payment-stat-card is-green">
            <span className="customer-payment-stat-icon is-green"><Megaphone size={18} /></span>
            <div className="customer-payment-stat-copy">
              <small>Promotions</small>
              <strong>{announcements.length}</strong>
              <span>On this page</span>
            </div>
          </article>
        </section>

        {orderNotifications.length > 0 && (
          <section className="customer-orders-panel customer-notification-list">
            <div className="customer-orders-section-heading">
              <div><h2>Order Updates</h2><p>Updates for orders placed by this account.</p></div>
            </div>
            {orderNotifications.map((notification) => (
              <article className={`customer-notification-item${notification.readAt ? "" : " is-unread"}`} key={notification.id}>
                <span className="customer-notification-icon"><Package size={18} /></span>
                <div>
                  <h2>{notification.title}</h2>
                  <p>{notification.body}</p>
                  <small>{dateFormat.format(notification.createdAt)} UTC</small>
                </div>
                {notification.orderId && (
                  <Link className="customer-order-view" href={`/orders/${encodeURIComponent(notification.orderId)}`}>
                    View order
                  </Link>
                )}
                <CustomerNotificationActions
                  notificationId={notification.readAt ? undefined : notification.id}
                />
              </article>
            ))}
          </section>
        )}

        {wishlistNotifications.length > 0 && (
          <section className="customer-orders-panel customer-notification-list">
            <div className="customer-orders-section-heading">
              <div><h2>Wishlist Alerts</h2><p>Price changes and items back in stock.</p></div>
            </div>
            {wishlistNotifications.map((notification) => (
              <article className={`customer-notification-item${notification.readAt ? "" : " is-unread"}`} key={notification.id}>
                <span className="customer-notification-icon"><Heart size={18} /></span>
                <div>
                  <h2>{notification.title}</h2>
                  <p>{notification.body}</p>
                  <small>{dateFormat.format(notification.createdAt)} UTC</small>
                </div>
                <Link
                  className="customer-order-view"
                  href="/account/wishlist"
                >
                  View wishlist
                </Link>
                <CustomerNotificationActions
                  notificationId={notification.readAt ? undefined : notification.id}
                />
              </article>
            ))}
          </section>
        )}

        {announcements.length > 0 && (
          <section className="customer-orders-panel customer-notification-list">
            <div className="customer-orders-section-heading">
              <div><h2>Promotions</h2><p>Current platform announcements and promotions.</p></div>
            </div>
            {announcements.map((announcement) => (
              <article className="customer-notification-item is-unread" key={announcement.id}>
                <span className="customer-notification-icon is-promotion"><Megaphone size={18} /></span>
                <div>
                  <span className={`customer-notification-priority is-${announcement.priority}`}>{announcement.priority}</span>
                  <h2>{announcement.title}</h2>
                  <p>{announcement.message}</p>
                  <small>Available until {dateFormat.format(announcement.endsAt)} UTC</small>
                </div>
                <CustomerNotificationActions announcementId={announcement.id} />
              </article>
            ))}
          </section>
        )}

        {orderNotifications.length === 0 &&
          wishlistNotifications.length === 0 &&
          announcements.length === 0 && (
          <section className="customer-orders-empty">
            <Bell aria-hidden="true" size={28} />
            <strong>No notifications</strong>
            <span>
              {page > 0
                ? "There are no more notifications on this page."
                : "Order updates, wishlist alerts, and promotions will appear here."}
            </span>
          </section>
        )}

        {(page > 0 || hasNextPage) && (
          <nav aria-label="Notification pages" className="customer-notifications-pagination">
            {page > 0 ? (
              <Link className="customer-orders-back" href={getPageHref(page - 1)}>
                Previous
              </Link>
            ) : <span />}
            <span>Page {page + 1}</span>
            {hasNextPage ? (
              <Link className="customer-orders-next" href={getPageHref(page + 1)}>
                Next
              </Link>
            ) : <span />}
          </nav>
        )}
      </div>
    </CustomerPortalLayout>
  );
}
