import "server-only";

import { SMTPClient } from "emailjs";
import type { MerchantStaffRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getMerchantStaffRoleLabel } from "@/lib/merchant-permissions";

function getApplicationUrl(path: string) {
  const configuredUrl =
    process.env.NEXTAUTH_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!configuredUrl) {
    throw new Error("Production site URL is not configured");
  }
  const baseUrl = configuredUrl.startsWith("http")
    ? configuredUrl
    : `https://${configuredUrl}`;
  return new URL(path, baseUrl).toString();
}

export async function sendMerchantStaffInvitationEmail({
  email,
  name,
  merchantName,
  role,
  roleLabel,
  token,
  expiresAt,
}: {
  email: string;
  name: string;
  merchantName: string;
  role: MerchantStaffRole;
  roleLabel?: string;
  token: string;
  expiresAt: Date;
}) {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
    select: {
      emailEnabled: true,
      smtpHost: true,
      smtpPort: true,
      smtpSecure: true,
      smtpUser: true,
      smtpFromName: true,
      smtpFromEmail: true,
    },
  });
  if (settings && !settings.emailEnabled) {
    throw new Error("Platform email delivery is disabled");
  }
  const host = settings?.smtpHost || process.env.SMTP_HOST;
  const port = settings?.smtpPort ?? Number(process.env.SMTP_PORT);
  const secure =
    settings?.smtpSecure ?? process.env.SMTP_SECURE?.toLowerCase() === "true";
  const user = settings?.smtpUser || process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = settings?.smtpFromEmail
    ? `"${settings.smtpFromName}" <${settings.smtpFromEmail}>`
    : process.env.SMTP_FROM;
  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !user ||
    !password ||
    !from
  ) {
    throw new Error("SMTP email provider is not configured");
  }

  const acceptUrl = getApplicationUrl(`/staff-invite/${encodeURIComponent(token)}`);
  const client = new SMTPClient({
    host,
    port,
    ssl: secure,
    tls: !secure,
    user,
    password,
    timeout: 10_000,
  });
  try {
    await client.sendAsync({
      from: settings?.smtpFromEmail
        ? `"${settings.smtpFromName}" <${settings.smtpFromEmail}>`
        : from,
      to: email,
      subject: `Invitation to join ${merchantName} on ILPhotoX Shop`,
      text: [
        `Hello ${name},`,
        "",
        `You have been invited to join ${merchantName} as ${roleLabel ?? getMerchantStaffRoleLabel(role)}.`,
        "",
        `Accept your invitation before ${expiresAt.toISOString()}:`,
        acceptUrl,
        "",
        "This invitation link can only be used once. If you were not expecting this invitation, you can ignore this email.",
      ].join("\n"),
    });
  } finally {
    client.smtp.close();
  }
}

export function getMerchantStaffInvitationPath(token: string) {
  return `/staff-invite/${encodeURIComponent(token)}`;
}
