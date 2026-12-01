import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { prisma } from "@/lib/prisma";
import {
  orderIdSchema,
  orderRefundReviewSchema,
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
      return Response.json({ error: "Invalid refund ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, orderRefundReviewSchema);
    if (!body.success) return body.response;
    if (!["approve", "reject", "cancel"].includes(body.data.action)) {
      return Response.json(
        { error: "Merchants cannot mark a refund as paid" },
        { status: 403 },
      );
    }

    const refund = await prisma.orderRefund.findFirst({
      where: {
        id: parsedId.data,
        order: { items: { some: { sellerId: seller.id } } },
      },
      select: { id: true, status: true },
    });
    if (!refund) {
      return Response.json({ error: "Return request not found" }, { status: 404 });
    }

    const status =
      body.data.action === "approve"
        ? "approved"
        : body.data.action === "reject"
          ? "rejected"
          : "cancelled";
    const changed = await prisma.orderRefund.updateMany({
      where: {
        id: refund.id,
        status:
          body.data.action === "cancel"
            ? "approved"
            : "requested",
      },
      data: {
        status,
        reviewedById: seller.id,
        reviewedAt: new Date(),
        refundedAt: null,
      },
    });
    if (changed.count !== 1) {
      return Response.json(
        { error: "This return request is no longer actionable" },
        { status: 409 },
      );
    }
    return Response.json(
      { id: refund.id, status },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to update merchant return request",
      "Return request could not be updated",
    );
  }
}
