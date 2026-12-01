import { z } from "zod";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { bannerSchema } from "@/lib/validation/marketing";
import { prisma } from "@/lib/prisma";

const statusSchema = z.object({
  id: z.string().trim().min(1).max(100),
  status: z.enum(["draft", "scheduled", "active", "paused", "ended", "cancelled"]),
}).strict();

export async function POST(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, bannerSchema);
    if (!body.success) return body.response;
    const banner = await prisma.homepageBanner.create({
      data: {
        title: body.data.title,
        subtitle: body.data.subtitle,
        imageUrl: body.data.imageUrl,
        hrefUrl: body.data.hrefUrl,
        placement: body.data.placement,
        status: body.data.status,
        position: body.data.position,
        startsAt: new Date(body.data.startsAt),
        endsAt: new Date(body.data.endsAt),
        createdById: merchant.id,
        merchantId: merchant.id,
      },
    });
    return Response.json(banner, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create merchant banner", "Banner could not be created");
  }
}

export async function PATCH(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, statusSchema);
    if (!body.success) return body.response;
    const changed = await prisma.homepageBanner.updateMany({
      where: { id: body.data.id, merchantId: merchant.id },
      data: { status: body.data.status },
    });
    if (changed.count !== 1) {
      return Response.json({ error: "Banner not found" }, { status: 404 });
    }
    return Response.json(body.data);
  } catch (error) {
    return apiErrorResponse(error, "Failed to update merchant banner", "Banner status could not be updated");
  }
}
