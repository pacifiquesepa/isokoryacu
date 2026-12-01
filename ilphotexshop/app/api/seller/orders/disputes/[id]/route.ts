import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { prisma } from "@/lib/prisma";
import {
  orderDisputeReviewSchema,
  orderIdSchema,
} from "@/lib/validation/orders";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const seller = await requireMerchantWorkspaceUser("orders.manage");
    const { id } = await context.params;
    const parsedId = orderIdSchema.safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid dispute ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, orderDisputeReviewSchema);
    if (!body.success) return body.response;
    if (body.data.action === "resolve" && !body.data.resolution?.trim()) {
      return Response.json(
        { error: "A resolution note is required" },
        { status: 400 },
      );
    }

    const dispute = await prisma.orderDispute.findFirst({
      where: {
        id: parsedId.data,
        order: { items: { some: { sellerId: seller.id } } },
      },
      select: { id: true, status: true },
    });
    if (!dispute) {
      return Response.json({ error: "Dispute not found" }, { status: 404 });
    }
    if (dispute.status === "resolved" || dispute.status === "closed") {
      return Response.json(
        { error: "This dispute is no longer actionable" },
        { status: 409 },
      );
    }

    const now = new Date();
    const status =
      body.data.action === "review"
        ? "under_review"
        : body.data.action === "resolve"
          ? "resolved"
          : "closed";
    const changed = await prisma.orderDispute.updateMany({
      where: { id: dispute.id, status: dispute.status },
      data:
        body.data.action === "review"
          ? { status }
          : body.data.action === "resolve"
            ? {
                status,
                resolution: body.data.resolution?.trim(),
                resolvedAt: now,
              }
            : {
                status,
                resolution: body.data.resolution?.trim() || null,
                closedAt: now,
              },
    });
    if (changed.count !== 1) {
      return Response.json(
        { error: "This dispute was updated by another actor" },
        { status: 409 },
      );
    }
    return Response.json(
      { id: dispute.id, status },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to update merchant dispute",
      "Dispute could not be updated",
    );
  }
}
