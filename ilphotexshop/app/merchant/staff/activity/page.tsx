import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchantPageUser, requireMerchantWorkspacePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Staff Activity History | Merchant portal" };
const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function formatAction(action: string) {
  return action.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function MerchantStaffActivityPage() {
  await requireMerchantWorkspacePermission("staff.manage");
  const merchant = await requireMerchantPageUser();
  const [staffEvents, invitationEvents] = await Promise.all([
    prisma.merchantStaffAudit.findMany({
      where: { merchantId: merchant.id },
      select: {
        id: true,
        action: true,
        detail: true,
        success: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
        target: { select: { name: true, email: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    prisma.merchantActivityAudit.findMany({
      where: { merchantId: merchant.id, action: { startsWith: "staff_invitation_" } },
      select: {
        id: true,
        action: true,
        entityLabel: true,
        details: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
  ]);

  return (
    <div className="merchant-page merchant-staff-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / Staff / Staff Activity History</div>
          <h1>Staff Activity History</h1>
          <p>Review staff access, role changes, and invitation events for this workspace.</p>
        </div>
        <Link className="merchant-secondary-action" href="/merchant/staff">
          All Staff
        </Link>
      </div>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div><h2>Staff access and role changes</h2><p>Most recent 100 recorded staff actions.</p></div>
        </div>
        {staffEvents.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr><th scope="col">When (UTC)</th><th scope="col">Action</th><th scope="col">Staff member</th><th scope="col">Performed by</th><th scope="col">Details</th></tr>
              </thead>
              <tbody>
                {staffEvents.map((event) => (
                  <tr key={event.id}>
                    <td>{dateFormat.format(event.createdAt)}</td>
                    <td>{formatAction(event.action)}</td>
                    <td><strong>{event.target.name}</strong><small>{event.target.email}</small></td>
                    <td><strong>{event.actor.name}</strong><small>{event.actor.email}</small></td>
                    <td>{event.detail}{!event.success && <strong> (Failed)</strong>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No staff access or role changes have been recorded.</div>
        )}
      </section>
      <section className="merchant-panel merchant-dashboard-section">
        <div className="merchant-panel-heading">
          <div><h2>Invitation activity</h2><p>Most recent 100 invitation creation, resend, cancellation, and acceptance events.</p></div>
        </div>
        {invitationEvents.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr><th scope="col">When (UTC)</th><th scope="col">Action</th><th scope="col">Invitee</th><th scope="col">Performed by</th><th scope="col">Details</th></tr>
              </thead>
              <tbody>
                {invitationEvents.map((event) => (
                  <tr key={event.id}>
                    <td>{dateFormat.format(event.createdAt)}</td>
                    <td>{formatAction(event.action)}</td>
                    <td>{event.entityLabel}</td>
                    <td><strong>{event.actor.name}</strong><small>{event.actor.email}</small></td>
                    <td>{event.details && typeof event.details === "object" && "role" in event.details
                      ? String(event.details.role)
                      : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No invitation activity has been recorded.</div>
        )}
      </section>
    </div>
  );
}
