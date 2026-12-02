import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const messageSchema = z.object({ body: z.string().trim().min(1).max(4000) }).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid ticket" }, { status: 400 });
    const body = await parseJsonRequest(request, messageSchema);
    if (!body.success) return body.response;
    const ticket = await prisma.supportTicket.findFirst({
      where: {
        id: parsedId.data,
        requesterId: customer.id,
        status: { notIn: ["resolved", "closed"] },
      },
      select: { id: true },
    });
    if (!ticket) return Response.json({ error: "Ticket cannot accept replies" }, { status: 409 });
    const message = await prisma.supportTicketMessage.create({
      data: { ticketId: ticket.id, senderId: customer.id, body: body.data.body },
    });
    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "open", updatedAt: new Date() },
    });
    return Response.json({ id: message.id }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to reply to support ticket", "Reply could not be sent");
  }
}
