import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { setAdminConversationTyping } from "@/lib/data-access/admin-communication";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const typingSchema = z.object({ typing: z.boolean() }).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("admin");
    const body = await parseJsonRequest(request, typingSchema);
    if (!body.success) return body.response;
    const { id } = await context.params;
    const updated = await setAdminConversationTyping(id, body.data.typing);
    if (!updated) {
      return Response.json({ error: "Conversation not found or closed" }, { status: 404 });
    }
    return Response.json({ typing: body.data.typing }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update typing status", "Typing status could not be updated");
  }
}
