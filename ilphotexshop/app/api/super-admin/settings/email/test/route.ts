import { SMTPClient } from "emailjs";
import { requireSuperAdminOnlyUser } from "@/lib/authorization";
import { getEmailSystemSettings } from "@/lib/data-access/super-admin-settings";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { z } from "zod";
import { authorizationErrorResponse } from "@/lib/authorization";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const testEmailSchema = z
  .object({ recipient: z.string().trim().email().max(254) })
  .strict();

export async function POST(request: Request) {
  try {
    await requireSuperAdminOnlyUser();
    const body = await parseJsonRequest(request, testEmailSchema);
    if (!body.success) return body.response;
    const settings = await getEmailSystemSettings();
    const password = process.env.SMTP_PASSWORD;
    if (
      !settings.emailEnabled ||
      !settings.smtpHost ||
      !settings.smtpUser ||
      !settings.smtpFromEmail ||
      !password
    ) {
      return Response.json(
        { error: "SMTP is not fully configured" },
        { status: 400 },
      );
    }
    const client = new SMTPClient({
      host: settings.smtpHost,
      port: settings.smtpPort,
      ssl: settings.smtpSecure,
      tls: !settings.smtpSecure,
      user: settings.smtpUser,
      password,
      timeout: 10_000,
    });
    try {
      await client.sendAsync({
        from: `"${settings.smtpFromName}" <${settings.smtpFromEmail}>`,
        to: body.data.recipient,
        subject: "ILPhotoX Shop SMTP test",
        text: "This is a test email sent from ILPhotoX Shop Super Admin settings.",
      });
    } finally {
      client.smtp.close();
    }
    return Response.json(
      { sent: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to send test email",
        "Test email could not be delivered",
      )
    );
  }
}
