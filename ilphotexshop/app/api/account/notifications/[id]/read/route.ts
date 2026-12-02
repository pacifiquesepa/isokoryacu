import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse } from "@/lib/http/api-error-response";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid notification" }, { status: 400 });
    const result = await prisma.orderNotification.updateMany({
      where: {
        id: parsedId.data,
        customerId: customer.id,
        recipientType: "customer",
        channel: "in_app",
      },
      data: { readAt: new Date() },
    });
    if (result.count !== 1) return Response.json({ error: "Notification not found" }, { status: 404 });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to mark notification read", "Notification could not be updated");
  }
}
