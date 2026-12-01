import { Suspense } from "react";
import Link from "next/link";
import { getSuperAdminSecurityPolicies } from "@/lib/data-access/super-admin-security-policies";

export const metadata = {
  title: "Password & Access Policies | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default function SecurityPoliciesPage() {
  return (
    <Suspense fallback={<div className="super-admin-loading">Loading access policies…</div>}>
      <SecurityPoliciesContent />
    </Suspense>
  );
}

async function SecurityPoliciesContent() {
  const policies = await getSuperAdminSecurityPolicies();

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">Workspace / Security &amp; Audit / Policies</div>
          <h1>Password &amp; Access Policies</h1>
          <p>Effective controls currently enforced by the application.</p>
        </div>
        <Link className="super-admin-back-action" href="/super-admin/security">All audit logs</Link>
      </div>
      <div className="super-admin-data-note" role="note">
        These are the effective application settings; this page does not expose editable values that are not wired into authentication.
      </div>
      <section className="super-admin-panel super-admin-audit-panel">
        <div className="super-admin-records-table-wrap">
          <table className="super-admin-records-table">
            <thead><tr><th scope="col">Policy</th><th scope="col">Effective value</th><th scope="col">Enforcement</th><th scope="col">Action</th></tr></thead>
            <tbody>{policies.map((policy) => (
              <tr key={policy.id}>
                <td><strong>{policy.name}</strong></td>
                <td>{policy.value}</td>
                <td>{policy.source}</td>
                <td>
                  <Link
                    className="super-admin-row-action"
                    href={`/super-admin/security/password-access-policies/${encodeURIComponent(policy.id)}`}
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
