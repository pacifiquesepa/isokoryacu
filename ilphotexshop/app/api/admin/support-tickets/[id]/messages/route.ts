import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { addAdminSupportTicketMessage } from "@/lib/data-access/admin-support-tickets";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
}).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireUserRole("admin");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid ticket ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, messageSchema);
    if (!body.success) return body.response;
    const message = await addAdminSupportTicketMessage(
      parsedId.data,
      admin.id,
      body.data.body,
    );
    if (!message) {
      return Response.json(
        { error: "Ticket not found or closed" },
        { status: 404 },
      );
    }
    return Response.json({ id: message.id }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to send support reply",
      "Reply could not be sent",
    );
  }
}
