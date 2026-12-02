import { requireSuperAdminOnlyUser } from "@/lib/authorization";
import { getSmsSystemSettings } from "@/lib/data-access/super-admin-settings";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { authorizationErrorResponse } from "@/lib/authorization";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { z } from "zod";

const testSmsSchema = z
  .object({
    recipient: z.string().trim().min(7).max(32),
  })
  .strict();

export async function POST(request: Request) {
  try {
    await requireSuperAdminOnlyUser();
    const body = await parseJsonRequest(request, testSmsSchema);
    if (!body.success) return body.response;
    const settings = await getSmsSystemSettings();
    const apiKey = process.env.SMS_API_KEY;
    if (
      !settings.smsEnabled ||
      !settings.smsApiBaseUrl ||
      !apiKey
    ) {
      return Response.json(
        { error: "SMS provider is not fully configured" },
        { status: 400 },
      );
    }

    const response = await fetch(settings.smsApiBaseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        sender: settings.smsSenderName,
        recipient: body.data.recipient,
        message: "This is a test SMS from ILPhotoX Shop.",
        provider: settings.smsProvider,
      }),
    });
    if (!response.ok) {
      return Response.json(
        { error: "SMS provider rejected the test message" },
        { status: 502 },
      );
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
        "Failed to send test SMS",
        "Test SMS could not be delivered",
      )
    );
  }
}
