import { z } from "zod";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { couponSchema } from "@/lib/validation/marketing";
import { prisma } from "@/lib/prisma";

const statusSchema = z.object({
  id: z.string().trim().min(1).max(100),
  status: z.enum(["draft", "scheduled", "active", "paused", "ended", "cancelled"]),
}).strict();

export async function POST(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, couponSchema);
    if (!body.success) return body.response;
    const existing = await prisma.coupon.findUnique({ where: { code: body.data.code } });
    if (existing) {
      return Response.json({ error: "Coupon code already exists" }, { status: 409 });
    }
    const startsAt = new Date(body.data.startsAt);
    const coupon = await prisma.coupon.create({
      data: {
        code: body.data.code,
        name: body.data.name,
        description: body.data.description,
        discountType: body.data.discountType,
        discountValue: body.data.discountValue,
        minimumSubtotal: body.data.minimumSubtotal,
        maximumDiscount: body.data.maximumDiscount,
        usageLimit: body.data.usageLimit,
        perUserLimit: body.data.perUserLimit,
        startsAt,
        endsAt: new Date(body.data.endsAt),
        status: startsAt.getTime() <= Date.now() ? "active" : "scheduled",
        createdById: merchant.id,
        merchantId: merchant.id,
      },
    });
    return Response.json(coupon, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create merchant coupon", "Coupon could not be created");
  }
}

export async function PATCH(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("marketing.manage");
    const body = await parseJsonRequest(request, statusSchema);
    if (!body.success) return body.response;
    const changed = await prisma.coupon.updateMany({
      where: { id: body.data.id, merchantId: merchant.id },
      data: { status: body.data.status },
    });
    if (changed.count !== 1) {
      return Response.json({ error: "Coupon not found" }, { status: 404 });
    }
    return Response.json(body.data);
  } catch (error) {
    return apiErrorResponse(error, "Failed to update merchant coupon", "Coupon status could not be updated");
  }
}
