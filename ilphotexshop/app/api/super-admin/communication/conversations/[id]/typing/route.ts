import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { setSuperAdminConversationTyping } from "@/lib/data-access/super-admin-communication";
import { z } from "zod";

const typingSchema = z.object({ typing: z.boolean() }).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("super_admin");
    const body = await parseJsonRequest(request, typingSchema);
    if (!body.success) return body.response;
    const { id } = await context.params;
    const changed = await setSuperAdminConversationTyping(id, body.data.typing);
    if (!changed) return Response.json({ error: "Conversation not found or closed" }, { status: 404 });
    return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update typing status", "Typing status could not be updated");
  }
}
