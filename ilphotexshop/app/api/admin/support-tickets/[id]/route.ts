import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { updateAdminSupportTicket } from "@/lib/data-access/admin-support-tickets";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";

const updateSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
}).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("admin");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) {
      return Response.json({ error: "Invalid ticket ID" }, { status: 400 });
    }
    const body = await parseJsonRequest(request, updateSchema);
    if (!body.success) return body.response;
    const updated = await updateAdminSupportTicket(parsedId.data, body.data.status);
    if (!updated) {
      return Response.json({ error: "Ticket not found" }, { status: 404 });
    }
    return Response.json({ success: true });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to update support ticket",
      "Ticket could not be updated",
    );
  }
}
