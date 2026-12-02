import type { Metadata } from "next";
import Link from "next/link";
import { Laptop } from "lucide-react";
import SecurityRecordActionButton from "@/components/super-admin/security-record-action";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import { getAccountSecuritySessions } from "@/lib/data-access/super-admin-security";

export const metadata: Metadata = {
  title: "Devices and sessions | ILPhotoX Shop",
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function SuperAdminDevicesPage() {
  const user = await requireSuperAdminPageUser(
    "/super-admin/account/devices",
  );
  const now = new Date();
  const sessions = await getAccountSecuritySessions(user.id);

  return (
    <div className="super-admin-record-detail-page">
      <div className="super-admin-page-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Profile &amp; Account / Devices &amp; Sessions
          </div>
          <h1>Devices &amp; Sessions</h1>
          <p>Review sessions belonging to this administrator account.</p>
        </div>
        <Laptop aria-hidden="true" size={25} />
      </div>

      <section className="super-admin-panel super-admin-profile-edit-panel">
        {sessions.length ? (
          <div className="super-admin-records-table-wrap">
            <table className="super-admin-records-table">
              <thead>
                <tr>
                  <th>Device</th>
                  <th>IP address</th>
                  <th>Last seen</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const active =
                    !session.isRevoked && session.expiresAt > now;
                  return (
                    <tr key={session.id}>
                      <td><strong>{session.deviceName ?? "Unknown device"}</strong></td>
                      <td>{session.ipAddress}</td>
                      <td>{dateFormat.format(session.lastSeenAt)}</td>
                      <td>{dateFormat.format(session.expiresAt)}</td>
                      <td>
                        {active
                          ? "Active"
                          : session.isRevoked
                            ? "Revoked"
                            : "Expired"}
                      </td>
                      <td>
                        <div className="super-admin-security-actions">
                          <Link
                            className="super-admin-row-action"
                            href={`/super-admin/account/devices/${encodeURIComponent(session.id)}`}
                          >
                            View
                          </Link>
                          {active && (
                            <SecurityRecordActionButton
                              action={{
                                label: "Revoke",
                                endpoint: `/api/security/sessions/${encodeURIComponent(session.id)}`,
                                method: "DELETE",
                              }}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="super-admin-records-empty">
            <Laptop aria-hidden="true" size={24} />
            <strong>No recorded sessions</strong>
            <span>Sessions appear after this account signs in.</span>
          </div>
        )}
      </section>
    </div>
  );
}
