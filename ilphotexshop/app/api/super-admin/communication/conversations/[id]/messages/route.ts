import { revalidatePath } from "next/cache";
import { readConversationAttachment } from "@/lib/http/conversation-attachment";
import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import {
  addConversationMessage,
  getSuperAdminConversationUpdates,
} from "@/lib/data-access/super-admin-communication";
import { addConversationMessageSchema } from "@/lib/validation/communication";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireUserRole("super_admin");
    const { id } = await context.params;
    let messageBody = "";
    let attachment: { data: Uint8Array; name: string; type: string } | undefined;
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > 5 * 1024 * 1024 + 128 * 1024) {
        return Response.json({ error: "Attachment must be 5 MB or smaller" }, { status: 413 });
      }
      const form = await request.formData();
      const rawBody = form.get("body");
      messageBody = typeof rawBody === "string" ? rawBody.trim() : "";
      try {
        attachment = await readConversationAttachment(form.get("attachment"));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invalid attachment";
        const status = message.includes("5 MB") ? 413 : 400;
        return Response.json({ error: message }, { status });
      }
      if (!messageBody && !attachment) {
        return Response.json({ error: "A message or attachment is required" }, { status: 400 });
      }
      if (messageBody.length > 4000) {
        return Response.json({ error: "Message must be 4,000 characters or fewer" }, { status: 400 });
      }
    } else {
      const body = await parseJsonRequest(request, addConversationMessageSchema);
      if (!body.success) return body.response;
      messageBody = body.data.body;
    }
    const changed = await addConversationMessage(id, actor.id, messageBody, attachment);
    if (!changed) return Response.json({ error: "Conversation not found or closed." }, { status: 404 });
    revalidatePath("/super-admin/communication");
    return Response.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to send message", "Message could not be sent");
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("super_admin");
    const { id } = await context.params;
    const updates = await getSuperAdminConversationUpdates(id);
    if (!updates) return Response.json({ error: "Conversation not found." }, { status: 404 });
    return Response.json(updates, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load conversation updates", "Conversation updates could not be loaded");
  }
}
