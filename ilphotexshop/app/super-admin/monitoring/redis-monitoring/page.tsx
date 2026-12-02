import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Clock3, Database, Zap } from "lucide-react";
import { getSuperAdminRedisMonitoring } from "@/lib/data-access/super-admin-redis-monitoring";

export const metadata: Metadata = {
  title: "Redis Monitoring | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function RedisMonitoringPage() {
  const redis = await getSuperAdminRedisMonitoring();
  const connected = redis.status === "connected";
  const notConfigured = redis.status === "not-configured";
  const statusLabel = connected
    ? "Connected"
    : notConfigured
      ? "Not configured"
      : "Unavailable";

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / System Monitoring / Redis Monitoring
          </div>
          <h1>Redis Monitoring</h1>
          <p>Upstash Redis status for rate limits, session indexing, and dashboard caching.</p>
        </div>
        <Zap aria-hidden="true" size={25} />
      </div>

      <section aria-label="Redis status" className="super-admin-records-summary">
        <article className={`super-admin-summary-card${connected ? " is-approved" : notConfigured ? "" : " is-rejected"}`}>
          <span><Database aria-hidden="true" size={16} /> Connection</span>
          <strong>{statusLabel}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span><Activity aria-hidden="true" size={16} /> Ping response</span>
          <strong>{redis.latency === null ? "—" : `${redis.latency} ms`}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span><Clock3 aria-hidden="true" size={16} /> Last checked (UTC)</span>
          <strong>{dateFormat.format(redis.checkedAt)}</strong>
        </article>
        <article className="super-admin-summary-card is-pending">
          <span><Activity aria-hidden="true" size={16} /> Email outbox pending</span>
          <strong>{redis.notificationOutbox.pending.toLocaleString("en-RW")}</strong>
        </article>
        <article className="super-admin-summary-card">
          <span><Clock3 aria-hidden="true" size={16} /> Email outbox processing</span>
          <strong>{redis.notificationOutbox.processing.toLocaleString("en-RW")}</strong>
        </article>
        <article className={`super-admin-summary-card${redis.scheduledProductsWorker.status === "running" ? " is-approved" : redis.scheduledProductsWorker.status === "not-configured" || redis.scheduledProductsWorker.status === "unavailable" ? "" : " is-rejected"}`}>
          <span><Clock3 aria-hidden="true" size={16} /> Scheduled-products worker</span>
          <strong>{redis.scheduledProductsWorker.status}</strong>
        </article>
      </section>

      <section className="super-admin-panel super-admin-health-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Monitoring details</h2>
            <p>A live ping is performed when this page loads.</p>
          </div>
        </div>
        <dl className="super-admin-health-details">
          <div>
            <dt>Redis status</dt>
            <dd>{statusLabel}</dd>
          </div>
          <div>
            <dt>Redis-backed features</dt>
            <dd>Rate limits, short-lived dashboard metrics, and security-session index</dd>
          </div>
          <div>
            <dt>Email delivery</dt>
            <dd>Event-driven Vercel Queue consumer; Redis is not used as the mail queue</dd>
          </div>
          <div>
            <dt>Scheduled-products worker heartbeat (UTC)</dt>
            <dd>
              {redis.scheduledProductsWorker.lastHeartbeatAt
                ? dateFormat.format(redis.scheduledProductsWorker.lastHeartbeatAt)
                : "No recent heartbeat"}
            </dd>
          </div>
          <div>
            <dt>Durable email outbox</dt>
            <dd>
              {redis.notificationOutbox.pending.toLocaleString("en-RW")} pending,{" "}
              {redis.notificationOutbox.processing.toLocaleString("en-RW")} processing
            </dd>
          </div>
          <div>
            <dt>Memory usage</dt>
            <dd>Not collected by this application</dd>
          </div>
          <div>
            <dt>Historical latency</dt>
            <dd>Not stored; only this check is shown</dd>
          </div>
        </dl>

        {redis.status === "unavailable" && (
          <p className="super-admin-health-error" role="status">
            Redis did not respond. Rate-limited operations may fail; review server logs and provider status.
          </p>
        )}
        {notConfigured && (
          <p className="super-admin-health-error" role="status">
            Redis credentials are not configured. Production rate-limited requests fail closed until Redis is configured.
          </p>
        )}
        <p className="super-admin-data-note" role="note">
          Outbox counts come from PostgreSQL; Vercel Queue delivery depth is not
          exposed by this page. Memory and historical performance metrics are not
          collected here. Connection, latency, and worker status are live
          snapshots, not saved monitoring records. See{" "}
          <Link href="/super-admin/monitoring/system-health">System Health</Link>{" "}
          for the combined application and database checks.
        </p>
      </section>
    </div>
  );
}
