import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { setCustomerConversationTyping } from "@/lib/data-access/customer-messages";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const typingSchema = z.object({ typing: z.boolean() }).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("customer");
    const body = await parseJsonRequest(request, typingSchema);
    if (!body.success) return body.response;
    const { id } = await context.params;
    const changed = await setCustomerConversationTyping(id, body.data.typing);
    if (!changed) {
      return Response.json({ error: "Conversation not found or closed" }, { status: 404 });
    }
    return Response.json({ typing: body.data.typing }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update typing status", "Typing status could not be updated");
  }
}
