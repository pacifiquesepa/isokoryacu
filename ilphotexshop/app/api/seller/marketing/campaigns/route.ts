import { z } from "zod";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { campaignSchema } from "@/lib/validation/marketing";
import { prisma } from "@/lib/prisma";

const statusSchema = z.object({
  id: z.string().trim().min(1).max(100),
  status: z.enum(["draft", "scheduled", "active", "paused", "ended", "cancelled"]),
}).strict();

export async function POST(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, campaignSchema);
    if (!body.success) return body.response;
    const campaign = await prisma.marketingCampaign.create({
      data: {
        name: body.data.name,
        description: body.data.description,
        kind: body.data.kind,
        status: body.data.status,
        startsAt: new Date(body.data.startsAt),
        endsAt: new Date(body.data.endsAt),
        createdById: merchant.id,
        merchantId: merchant.id,
      },
    });
    return Response.json(campaign, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create merchant campaign", "Campaign could not be created");
  }
}

export async function PATCH(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, statusSchema);
    if (!body.success) return body.response;
    const changed = await prisma.marketingCampaign.updateMany({
      where: { id: body.data.id, merchantId: merchant.id },
      data: { status: body.data.status },
    });
    if (changed.count !== 1) {
      return Response.json({ error: "Campaign not found" }, { status: 404 });
    }
    return Response.json(body.data);
  } catch (error) {
    return apiErrorResponse(error, "Failed to update merchant campaign", "Campaign status could not be updated");
  }
}
