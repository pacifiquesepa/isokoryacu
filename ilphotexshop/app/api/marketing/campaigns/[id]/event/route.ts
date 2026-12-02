import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { recordCampaignEvent } from "@/lib/data-access/super-admin-marketing";
import {
  CAMPAIGN_ATTRIBUTION_COOKIE,
  CAMPAIGN_ATTRIBUTION_MAX_AGE_SECONDS,
  createCampaignAttributionToken,
} from "@/lib/marketing/campaign-attribution";
import { campaignActivityEventSchema } from "@/lib/validation/marketing";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await parseJsonRequest(
      request,
      campaignActivityEventSchema,
    );
    if (!body.success) return body.response;
    const event = await recordCampaignEvent(id, body.data.type);
    if (!event) return Response.json({ error: "Campaign is not active" }, { status: 404 });
    const response = NextResponse.json({ id: event.id }, { status: 201 });
    if (body.data.type === "click") {
      response.cookies.set(
        CAMPAIGN_ATTRIBUTION_COOKIE,
        createCampaignAttributionToken(id),
        {
          httpOnly: true,
          maxAge: CAMPAIGN_ATTRIBUTION_MAX_AGE_SECONDS,
          path: "/",
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        },
      );
    }
    return response;
  } catch (error) {
    return apiErrorResponse(error, "Failed to record campaign event", "Campaign event could not be recorded");
  }
}
