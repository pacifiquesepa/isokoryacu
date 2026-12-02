import { z } from "zod";
import { addMerchantSupportTicketMessage } from "@/lib/data-access/merchant-portal";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { apiErrorResponse } from "@/lib/http/api-error-response";

const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
}).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid ticket ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, messageSchema);
    if (!body.success) return body.response;
    const message = await addMerchantSupportTicketMessage(
      parsedId.data,
      body.data.body,
    );
    if (!message) {
      return Response.json(
        { error: "Ticket is unavailable or no longer accepts replies" },
        { status: 404 },
      );
    }
    return Response.json({ id: message.id }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to send support ticket reply",
      "Reply could not be sent",
    );
  }
}
