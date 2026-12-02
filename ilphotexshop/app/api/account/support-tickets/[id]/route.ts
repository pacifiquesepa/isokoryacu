import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const statusSchema = z.object({ status: z.enum(["open", "closed"]) }).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid ticket" }, { status: 400 });
    const body = await parseJsonRequest(request, statusSchema);
    if (!body.success) return body.response;
    const result = await prisma.supportTicket.updateMany({
      where: {
        id: parsedId.data,
        requesterId: customer.id,
        status: body.data.status === "open"
          ? "closed"
          : { in: ["open", "in_progress", "resolved"] },
      },
      data: {
        status: body.data.status,
        ...(body.data.status === "closed"
          ? { closedAt: new Date(), resolvedAt: null }
          : { closedAt: null }),
      },
    });
    if (result.count !== 1) return Response.json({ error: "Ticket could not be updated" }, { status: 409 });
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update support ticket", "Ticket status could not be changed");
  }
}
