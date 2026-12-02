import type { Metadata } from "next";
import MerchantSessionRevokeAction from "@/components/merchant/session-revoke-action";
import MerchantSettingsSection from "@/components/merchant/settings-section";
import { requireAuthenticatedUser } from "@/lib/authorization";
import { getAccountSecuritySessions } from "@/lib/data-access/super-admin-security";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Device & Session Management | Merchant portal",
};

const dateFormat = new Intl.DateTimeFormat("en-RW", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function MerchantDevicesPage() {
  const account = await requireAuthenticatedUser();
  const [sessions, devices] = await Promise.all([
    getAccountSecuritySessions(account.id),
    prisma.securityDevice.findMany({
      where: { userId: account.id },
      select: {
        id: true,
        deviceName: true,
        lastIpAddress: true,
        trusted: true,
        blocked: true,
        lastSeenAt: true,
      },
      orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
  ]);
  const now = new Date();
  const activeSessionCount = sessions.filter(
    (session) => !session.isRevoked && session.expiresAt > now,
  ).length;

  return (
    <MerchantSettingsSection
      description="Review devices associated with your account and revoke active sign-in sessions."
      title="Device & Session Management"
    >
      <section className="merchant-settings-subsection">
        <div className="merchant-panel-heading">
          <div>
            <h2>Active sessions</h2>
            <p>{activeSessionCount} active session{activeSessionCount === 1 ? "" : "s"}</p>
          </div>
        </div>
        {sessions.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Session</th>
                  <th scope="col">IP address</th>
                  <th scope="col">Last seen (UTC)</th>
                  <th scope="col">Expires (UTC)</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const active = !session.isRevoked && session.expiresAt > now;
                  return (
                    <tr key={session.id}>
                      <td>{session.deviceName ?? "Unknown device"}</td>
                      <td>{session.ipAddress}</td>
                      <td>{dateFormat.format(session.lastSeenAt)}</td>
                      <td>{dateFormat.format(session.expiresAt)}</td>
                      <td>{session.isRevoked ? "Revoked" : active ? "Active" : "Expired"}</td>
                      <td>
                        {active ? (
                          <MerchantSessionRevokeAction sessionId={session.id} />
                        ) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No recorded sessions yet.</div>
        )}
      </section>
      <section className="merchant-settings-subsection">
        <div className="merchant-panel-heading">
          <div>
            <h2>Known devices</h2>
            <p>Device trust and block status are managed by your security administrator.</p>
          </div>
        </div>
        {devices.length ? (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th scope="col">Device</th>
                  <th scope="col">Last IP address</th>
                  <th scope="col">Last seen (UTC)</th>
                  <th scope="col">Security status</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((device) => (
                  <tr key={device.id}>
                    <td>{device.deviceName}</td>
                    <td>{device.lastIpAddress}</td>
                    <td>{dateFormat.format(device.lastSeenAt)}</td>
                    <td>
                      {device.blocked ? "Blocked" : device.trusted ? "Trusted" : "Not trusted"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="merchant-empty-state">No known devices have been recorded.</div>
        )}
      </section>
    </MerchantSettingsSection>
  );
}
