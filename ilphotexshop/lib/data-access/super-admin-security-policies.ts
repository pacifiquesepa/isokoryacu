import "server-only";

import { requireSuperAdminPageUser } from "@/lib/authorization";

function getEffectiveSecurityPolicies() {
  return [
    {
      id: "minimum-password-length",
      name: "Minimum password length",
      value: "12 characters",
      source: "Enforced on account registration and password change",
    },
    {
      id: "password-maximum",
      name: "Password maximum",
      value: "72 bytes",
      source: "Enforced by credential validation and bcrypt limits",
    },
    {
      id: "session-lifetime",
      name: "Session lifetime",
      value: "8 hours",
      source: "Enforced by NextAuth and the revocable session registry",
    },
    {
      id: "login-rate-limits",
      name: "Login rate limits",
      value: "15 attempts per IP and 5 per email/IP pair per 15 minutes",
      source:
        "Requires configured Upstash Redis in production; sign-in fails closed if unavailable",
    },
    {
      id: "inactive-accounts",
      name: "Inactive / suspended / archived accounts",
      value: "Sign-in denied",
      source: "Enforced during credentials authentication and session checks",
    },
    {
      id: "authenticator-app",
      name: "Authenticator app",
      value: "Optional per account",
      source:
        "Encrypted TOTP secrets; configure SECURITY_TOTP_ENCRYPTION_KEY before enrollment",
    },
    {
      id: "ip-header-trust",
      name: "IP header trust",
      value:
        process.env.AUTH_TRUST_PROXY_HEADERS === "true"
          ? "Trusted proxy headers enabled"
          : "Proxy headers not trusted; IP recorded as unknown",
      source:
        "Set AUTH_TRUST_PROXY_HEADERS=true only behind a trusted proxy",
    },
  ];
}

export async function getSuperAdminSecurityPolicies() {
  await requireSuperAdminPageUser("/super-admin/security/password-access-policies");
  return getEffectiveSecurityPolicies();
}

export async function getSuperAdminSecurityPolicyDetail(id: string) {
  await requireSuperAdminPageUser("/super-admin/security/password-access-policies");
  return (
    getEffectiveSecurityPolicies().find((policy) => policy.id === id) ?? null
  );
}
