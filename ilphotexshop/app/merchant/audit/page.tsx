import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ReceiptText } from "lucide-react";
import MerchantTableExportActions, {
  type MerchantTableExportRecord,
} from "@/components/merchant/merchant-table-export-actions";
import { getMerchantAuditData } from "@/lib/data-access/merchant-portal";
import { requireMerchantWorkspacePermission } from "@/lib/authorization";
import MerchantLoadingState from "@/components/merchant/loading-state";

export const metadata: Metadata = { title: "Audit Logs | Merchant portal" };
const dateFormat = new Intl.DateTimeFormat("en-RW", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
type MerchantAuditPageKey = "login" | "sessions" | "devices" | "activity";
type MerchantAuditSearchParams = Partial<
  Record<MerchantAuditPageKey, string | string[]>
>;

function parsePage(value: string | string[] | undefined) {
  const parsed = Number(Array.isArray(value) ? value[0] : value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getChangedFields(details: unknown) {
  if (
    !details ||
    typeof details !== "object" ||
    Array.isArray(details) ||
    !("changedFields" in details) ||
    !Array.isArray(details.changedFields)
  ) {
    return "Activity recorded";
  }
  const fallback = details.changedFields.filter(
    (field): field is string => typeof field === "string",
  ).join(", ") || "Activity recorded";
  if (
    !("changes" in details) ||
    !details.changes ||
    typeof details.changes !== "object" ||
    Array.isArray(details.changes)
  ) {
    return fallback;
  }
  const changes = Object.entries(details.changes).map(([field, change]) => {
    if (!change || typeof change !== "object" || Array.isArray(change) || !("from" in change)) {
      return field;
    }
    const format = (value: unknown) => {
      const text = value === null
        ? "—"
        : typeof value === "string"
          ? value
          : JSON.stringify(value) ?? "—";
      return text.length > 80 ? `${text.slice(0, 77)}...` : text;
    };
    return `${field}: ${format(change.from)} → ${format("to" in change ? change.to : null)}`;
  });
  return changes.join("; ").slice(0, 500) || fallback;
}

function AuditPagination({
  page,
  total,
  pageSize,
  pageKey,
  pageValues,
}: {
  page: number;
  total: number;
  pageSize: number;
  pageKey: MerchantAuditPageKey;
  pageValues: Record<MerchantAuditPageKey, number>;
}) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;
  const hrefFor = (nextPage: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(pageValues)) {
      const current = key === pageKey ? nextPage : value;
      if (current > 1) params.set(key, String(current));
    }
    return `/merchant/audit?${params.toString()}`;
  };
  return (
    <nav aria-label={`${pageKey} audit pages`} className="merchant-audit-pagination">
      <span>Page {page} of {totalPages} · {total} records</span>
      <div>
        {page > 1 ? <Link href={hrefFor(page - 1)}>Previous</Link> : null}
        {page < totalPages ? <Link href={hrefFor(page + 1)}>Next</Link> : null}
      </div>
    </nav>
  );
}

export default function MerchantAuditPage({
  searchParams,
}: {
  searchParams: Promise<MerchantAuditSearchParams>;
}) {
  return (
    <Suspense fallback={<MerchantLoadingState />}>
      <MerchantAuditContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MerchantAuditContent({
  searchParams,
}: {
  searchParams: Promise<MerchantAuditSearchParams>;
}) {
  await requireMerchantWorkspacePermission("audit.view");
  const search = await searchParams;
  const pageValues = {
    login: parsePage(search.login),
    sessions: parsePage(search.sessions),
    devices: parsePage(search.devices),
    activity: parsePage(search.activity),
  };
  const data = await getMerchantAuditData(pageValues);
  const staffExport: MerchantTableExportRecord[] = data.staffChanges.map(
    (staff) => ({
      title: staff.user.name,
      fields: [
        { label: "Email", value: staff.user.email },
        { label: "Role", value: staff.role },
        { label: "Status", value: staff.status },
        { label: "Last updated", value: dateFormat.format(staff.updatedAt) },
      ],
    }),
  );
  const staffAuditExport: MerchantTableExportRecord[] = data.staffAudits.map(
    (audit) => ({
      title: `${audit.action.replaceAll("_", " ")} · ${audit.target.name}`,
      fields: [
        { label: "Time", value: dateFormat.format(audit.createdAt) },
        { label: "Actor", value: `${audit.actor.name} · ${audit.actor.email}` },
        { label: "Target", value: `${audit.target.name} · ${audit.target.email}` },
        { label: "Action", value: audit.action.replaceAll("_", " ") },
        { label: "Details", value: audit.detail },
        { label: "Result", value: audit.success ? "Success" : "Failed" },
      ],
    }),
  );
  const movementExport: MerchantTableExportRecord[] = data.stockMovements.map(
    (movement) => ({
      title: `${movement.productName} · ${dateFormat.format(movement.createdAt)}`,
      fields: [
        { label: "Date", value: dateFormat.format(movement.createdAt) },
        { label: "Product", value: movement.productName },
        { label: "Type", value: movement.type },
        {
          label: "Change",
          value: `${movement.quantityChange > 0 ? "+" : ""}${movement.quantityChange}`,
        },
        { label: "Reason", value: movement.reason },
      ],
    }),
  );
  const payoutExport: MerchantTableExportRecord[] = data.payoutRequests.map(
    (payout) => ({
      title: `Payout ${payout.id.slice(-8).toUpperCase()}`,
      fields: [
        { label: "Amount", value: `${payout.amount.toLocaleString("en-RW")} RWF` },
        { label: "Status", value: payout.status },
        { label: "Requested", value: dateFormat.format(payout.requestedAt) },
      ],
    }),
  );
  const loginExport: MerchantTableExportRecord[] = data.loginEvents.map((event) => ({
    title: `${event.outcome} · ${event.user?.name ?? event.email}`,
    fields: [
      { label: "Time", value: dateFormat.format(event.createdAt) },
      { label: "Account", value: event.user?.email ?? event.email },
      { label: "Outcome", value: event.outcome },
      { label: "Device", value: event.deviceName ?? "Unknown" },
      { label: "Browser details", value: event.userAgent ?? "Unknown" },
      { label: "IP", value: event.ipAddress },
      { label: "Reason", value: event.reason ?? "—" },
    ],
  }));
  const accessExport: MerchantTableExportRecord[] = data.accessChanges.map((event) => ({
    title: `Merchant access · ${event.action}`,
    fields: [
      { label: "Time", value: dateFormat.format(event.createdAt) },
      { label: "Actor", value: `${event.actor.name} · ${event.actor.email}` },
      { label: "Action", value: event.action },
      { label: "Reason", value: event.reason ?? "—" },
    ],
  }));
  const sessionExport: MerchantTableExportRecord[] = data.sessions.map((session) => ({
    title: `${session.deviceName ?? "Device"} · ${session.user.name}`,
    fields: [
      { label: "Account", value: session.user.email },
      { label: "IP", value: session.ipAddress },
      { label: "Browser details", value: session.userAgent ?? "Unknown" },
      { label: "Started", value: dateFormat.format(session.createdAt) },
      { label: "Last active", value: dateFormat.format(session.lastSeenAt) },
      { label: "Expires", value: dateFormat.format(session.expiresAt) },
      { label: "Status", value: session.isRevoked ? "Revoked" : "Active" },
      { label: "Revoked", value: session.revokedAt ? dateFormat.format(session.revokedAt) : "—" },
    ],
  }));
  const deviceExport: MerchantTableExportRecord[] = data.devices.map((device) => ({
    title: `${device.deviceName} · ${device.user.name}`,
    fields: [
      { label: "Account", value: device.user.email },
      { label: "Last IP", value: device.lastIpAddress },
      { label: "First seen", value: dateFormat.format(device.createdAt) },
      { label: "Last seen", value: dateFormat.format(device.lastSeenAt) },
      { label: "Trusted", value: device.trusted ? "Yes" : "No" },
      { label: "Blocked", value: device.blocked ? "Yes" : "No" },
    ],
  }));
  const activityExport: MerchantTableExportRecord[] = data.activityEvents.map((event) => ({
    title: `${event.entityType} · ${event.entityLabel}`,
    fields: [
      { label: "Time", value: dateFormat.format(event.createdAt) },
      { label: "Actor", value: `${event.actor.name} · ${event.actor.email}` },
      { label: "Action", value: event.action.replaceAll("_", " ") },
      { label: "Changed fields", value: getChangedFields(event.details) },
    ],
  }));
  return (
    <div className="merchant-page" id="all-activities">
      <div className="merchant-page-heading"><div><div className="merchant-breadcrumb">Workspace / Audit Logs</div><h1>Audit Logs</h1><p>Read-only activity history for this merchant workspace.</p></div></div>
      <nav aria-label="Audit log sections" className="merchant-filter-tabs merchant-audit-tabs">
        <Link href="/merchant/audit#all-activities">All Activities</Link>
        <Link href="/merchant/audit#login-history">Login History</Link>
        <Link href="/merchant/audit#product-activities">Product Activities</Link>
        <Link href="/merchant/audit#order-activities">Order Activities</Link>
        <Link href="/merchant/audit#financial-activities">Financial Activities</Link>
        <Link href="/merchant/audit#staff-activities">Staff Activities</Link>
        <Link href="/merchant/audit#settings-activities">Settings Changes</Link>
        <Link href="/merchant/audit#active-sessions">Active Sessions</Link>
        <Link href="/merchant/audit#recognized-devices">Recognized Devices</Link>
      </nav>
      <section aria-label="Audit summary" className="merchant-metrics">
        <article className="merchant-metric-card is-blue"><span className="merchant-metric-top">Activity records</span><strong>{data.activityEventsTotal}</strong></article>
        <article className="merchant-metric-card is-purple"><span className="merchant-metric-top">Login records</span><strong>{data.loginEventsTotal}</strong></article>
        <article className="merchant-metric-card is-green"><span className="merchant-metric-top">Active sessions</span><strong>{data.sessions.filter((session) => !session.isRevoked).length}</strong></article>
        <article className="merchant-metric-card is-yellow"><span className="merchant-metric-top">Order timeline events</span><strong>{data.orderEvents.length}</strong></article>
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="login-history">
        <div className="merchant-panel-heading"><div><h2><ReceiptText size={18} /> Login history</h2><p>Sign-ins for the owner and all current or former staff accounts.</p></div></div>
        {data.loginEvents.length ? (
          <>
            <MerchantTableExportActions records={loginExport} title="Login history" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Date</th><th>Account</th><th>Outcome</th><th>IP</th><th>Device</th><th>Browser details</th><th>Reason</th></tr></thead><tbody>{data.loginEvents.map((event) => <tr key={event.id}><td>{dateFormat.format(event.createdAt)}</td><td>{event.user?.name ?? "Unknown"}<small>{event.user?.email ?? event.email}</small></td><td>{event.outcome}</td><td>{event.ipAddress}</td><td>{event.deviceName ?? "Unknown"}</td><td>{event.userAgent ?? "Unknown"}</td><td>{event.reason ?? "—"}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No login events recorded.</div>}
        <AuditPagination page={data.loginPage} total={data.loginEventsTotal} pageSize={data.pageSize} pageKey="login" pageValues={pageValues} />
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="active-sessions">
        <div className="merchant-panel-heading"><div><h2>Account sessions</h2><p>Current and revoked sessions, including sign-in and last-active times.</p></div></div>
        {data.sessions.length ? (
          <>
            <MerchantTableExportActions records={sessionExport} title="Account sessions" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Account</th><th>Device</th><th>Browser details</th><th>IP</th><th>Started</th><th>Last active</th><th>Expires</th><th>Status</th></tr></thead><tbody>{data.sessions.map((session) => <tr key={session.id}><td>{session.user.name}<small>{session.user.email}</small></td><td>{session.deviceName ?? "Unknown"}</td><td>{session.userAgent ?? "Unknown"}</td><td>{session.ipAddress}</td><td>{dateFormat.format(session.createdAt)}</td><td>{dateFormat.format(session.lastSeenAt)}</td><td>{dateFormat.format(session.expiresAt)}</td><td>{session.isRevoked ? `Revoked${session.revokedAt ? ` · ${dateFormat.format(session.revokedAt)}` : ""}` : session.expiresAt > new Date() ? "Active" : "Expired"}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No sessions recorded.</div>}
        <AuditPagination page={data.sessionPage} total={data.sessionsTotal} pageSize={data.pageSize} pageKey="sessions" pageValues={pageValues} />
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="recognized-devices">
        <div className="merchant-panel-heading"><div><h2>Recognized devices</h2><p>Known devices, trust/block status, and last seen locations.</p></div></div>
        {data.devices.length ? (
          <>
            <MerchantTableExportActions records={deviceExport} title="Recognized devices" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Account</th><th>Device</th><th>Last IP</th><th>First seen</th><th>Last seen</th><th>Trusted</th><th>Blocked</th></tr></thead><tbody>{data.devices.map((device) => <tr key={device.id}><td>{device.user.name}<small>{device.user.email}</small></td><td>{device.deviceName}</td><td>{device.lastIpAddress}</td><td>{dateFormat.format(device.createdAt)}</td><td>{dateFormat.format(device.lastSeenAt)}</td><td>{device.trusted ? "Yes" : "No"}</td><td>{device.blocked ? "Yes" : "No"}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No recognized devices recorded.</div>}
        <AuditPagination page={data.devicePage} total={data.devicesTotal} pageSize={data.pageSize} pageKey="devices" pageValues={pageValues} />
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="product-activities">
        <div className="merchant-panel-heading"><div><h2>Product and shop activity</h2><p>Successful product and shop changes with the acting account and affected fields.</p></div></div>
        {data.activityEvents.filter((event) => event.entityType === "product" || event.entityType === "shop").length ? (
          <>
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Time</th><th>Area</th><th>Record</th><th>Action</th><th>Changed fields</th><th>Actor</th></tr></thead><tbody>{data.activityEvents.filter((event) => event.entityType === "product" || event.entityType === "shop").map((event) => <tr key={event.id}><td>{dateFormat.format(event.createdAt)}</td><td>{event.entityType}</td><td>{event.entityLabel}</td><td>{event.action.replaceAll("_", " ")}</td><td>{getChangedFields(event.details)}</td><td>{event.actor.name}<small>{event.actor.email}</small></td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No product or shop changes recorded yet.</div>}
        <AuditPagination page={data.activityPage} total={data.activityEventsTotal} pageSize={data.pageSize} pageKey="activity" pageValues={pageValues} />
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="settings-activities">
        <div className="merchant-panel-heading"><div><h2>Settings changes</h2><p>Notification, profile, password, two-factor and preference activity.</p></div></div>
        {data.activityEvents.filter((event) => ["settings", "security", "session", "device"].includes(event.entityType)).length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Time</th><th>Area</th><th>Record</th><th>Action</th><th>Changed fields</th><th>Actor</th></tr></thead>
              <tbody>
                {data.activityEvents.filter((event) => ["settings", "security", "session", "device"].includes(event.entityType)).map((event) => (
                  <tr key={event.id}>
                    <td>{dateFormat.format(event.createdAt)}</td>
                    <td>{event.entityType}</td>
                    <td>{event.entityLabel}</td>
                    <td>{event.action.replaceAll("_", " ")}</td>
                    <td>{getChangedFields(event.details)}</td>
                    <td>{event.actor.name}<small>{event.actor.email}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No settings or security changes recorded yet.</div>
        )}
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="order-activities">
        <div className="merchant-panel-heading"><div><h2>Order activities</h2><p>Recorded changes for orders and fulfillment handled by this merchant workspace.</p></div></div>
        {data.orderEvents.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Time</th><th>Order</th><th>Event</th><th>Fulfillment status</th><th>Carrier / tracking</th><th>Actor</th></tr></thead>
              <tbody>
                {data.orderEvents.map((event) => (
                  <tr key={event.id}>
                    <td>{dateFormat.format(event.createdAt)}</td>
                    <td>{event.fulfillment.orderId.slice(-8).toUpperCase()}</td>
                    <td>{event.eventType.replaceAll("_", " ")}</td>
                    <td>{event.fulfillment.status.replaceAll("_", " ")}</td>
                    <td>{event.fulfillment.carrier || "—"}<small>{event.fulfillment.trackingNumber || "No tracking number"}</small></td>
                    <td>{event.actor?.name ?? "System"}<small>{event.actor?.email ?? "Automated event"}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No order activities recorded.</div>
        )}
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="staff-activities">
        <div className="merchant-panel-heading"><div><h2>Staff assignments</h2></div></div>
        {data.staffChanges.length ? (
          <>
            <MerchantTableExportActions records={staffExport} title="Staff assignments" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Staff</th><th>Role</th><th>Status</th><th>Updated</th></tr></thead><tbody>{data.staffChanges.map((staff) => <tr key={staff.id}><td><strong>{staff.user.name}</strong><small>{staff.user.email}</small></td><td>{staff.role}</td><td>{staff.status}</td><td>{dateFormat.format(staff.updatedAt)}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No staff activity recorded.</div>}
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading"><div><h2>Merchant account access</h2><p>Administrative suspension and reactivation history.</p></div></div>
        {data.accessChanges.length ? (
          <>
            <MerchantTableExportActions records={accessExport} title="Merchant account access history" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Reason</th></tr></thead><tbody>{data.accessChanges.map((event) => <tr key={event.id}><td>{dateFormat.format(event.createdAt)}</td><td>{event.action}</td><td>{event.actor.name}<small>{event.actor.email}</small></td><td>{event.reason ?? "—"}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No account access changes recorded.</div>}
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div><h2>Staff security audit</h2><p>Immutable assignment and permission activity.</p></div>
        </div>
        {data.staffAudits.length ? (
          <>
          <MerchantTableExportActions records={staffAuditExport} title="Staff security audit" />
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead><tr><th>Time</th><th>Actor</th><th>Target</th><th>Action</th><th>Details</th><th>Result</th></tr></thead>
              <tbody>
                {data.staffAudits.map((audit) => (
                  <tr key={audit.id}>
                    <td>{dateFormat.format(audit.createdAt)}</td>
                    <td><strong>{audit.actor.name}</strong><small>{audit.actor.email}</small></td>
                    <td><strong>{audit.target.name}</strong><small>{audit.target.email}</small></td>
                    <td>{audit.action.replaceAll("_", " ")}</td>
                    <td>{audit.detail}</td>
                    <td><span className={`merchant-status is-${audit.success ? "fulfilled" : "cancelled"}`}>{audit.success ? "Success" : "Failed"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <div className="merchant-empty-state">No staff security activity recorded.</div>
        )}
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading"><div><h2>Inventory movements</h2></div></div>
        {data.stockMovements.length ? (
          <>
            <MerchantTableExportActions records={movementExport} title="Inventory movements" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Change</th><th>Reason</th></tr></thead><tbody>{data.stockMovements.map((movement) => <tr key={movement.id}><td>{dateFormat.format(movement.createdAt)}</td><td>{movement.productName}</td><td>{movement.type}</td><td>{movement.quantityChange > 0 ? "+" : ""}{movement.quantityChange}</td><td>{movement.reason}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No inventory movements recorded.</div>}
      </section>
      <section className="merchant-panel merchant-dashboard-section" id="financial-activities">
        <div className="merchant-panel-heading"><div><h2>Financial activity</h2></div></div>
        {data.payoutRequests.length ? (
          <>
            <MerchantTableExportActions records={payoutExport} title="Payout activity" />
            <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Request</th><th>Amount</th><th>Status</th><th>Requested</th></tr></thead><tbody>{data.payoutRequests.map((payout) => <tr key={payout.id}><td>{payout.id.slice(-8).toUpperCase()}</td><td>{payout.amount.toLocaleString("en-RW")} RWF</td><td>{payout.status}</td><td>{dateFormat.format(payout.requestedAt)}</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="merchant-empty-state">No payout activity recorded.</div>}
      </section>
    </div>
  );
}
