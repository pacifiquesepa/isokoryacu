import { z } from "zod";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { prisma } from "@/lib/prisma";
import {
  createAuditChanges,
  recordMerchantActivityAudit,
} from "@/lib/data-access/merchant-activity-audit";

const preferenceSchema = z
  .object({
    notificationEmail: z.boolean().optional(),
    notificationInApp: z.boolean().optional(),
    notificationWhatsapp: z.boolean().optional(),
    appearance: z.enum(["light", "dark", "system"]).optional(),
    language: z.enum(["en", "fr", "rw"]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one preference is required",
  });

export async function GET() {
  try {
    const merchant = await requireMerchantWorkspaceUser("settings.manage");
    const preference = await prisma.merchantPreference.findUnique({
      where: { merchantId: merchant.id },
    });
    return Response.json(
      preference ?? {
        notificationEmail: true,
        notificationInApp: true,
        notificationWhatsapp: false,
        appearance: "system",
        language: "en",
      },
    );
  } catch (error) {
    return apiErrorResponse(error, "Failed to read merchant preferences", "Preferences could not be loaded");
  }
}

export async function PUT(request: Request) {
  try {
    const merchant = await requireMerchantWorkspaceUser("settings.manage");
    const body = await parseJsonRequest(request, preferenceSchema);
    if (!body.success) return body.response;
    const preference = await prisma.$transaction(async (transaction) => {
      const previous = await transaction.merchantPreference.findUnique({
        where: { merchantId: merchant.id },
      });
      const changedFields = Object.keys(body.data).filter(
        (key) => previous?.[key as keyof typeof previous] !== body.data[key as keyof typeof body.data],
      );
      const updated = await transaction.merchantPreference.upsert({
        where: { merchantId: merchant.id },
        create: { merchantId: merchant.id, ...body.data },
        update: body.data,
      });
      if (changedFields.length) {
        await recordMerchantActivityAudit(transaction, {
          merchantId: merchant.id,
          actorId: merchant.actorId ?? merchant.id,
          entityType: "settings",
          entityId: merchant.id,
          entityLabel: "Merchant preferences",
          action: "updated",
          details: {
            changedFields,
            changes: createAuditChanges(previous ?? {}, body.data, changedFields),
          },
        });
      }
      return updated;
    });
    return Response.json(preference, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update merchant preferences", "Preferences could not be saved");
  }
}
