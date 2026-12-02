import { z } from "zod";
import {
  addCustomerConversationMessage,
  getCustomerConversationHistory,
  getCustomerConversationUpdates,
} from "@/lib/data-access/customer-messages";
import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { readConversationAttachment } from "@/lib/http/conversation-attachment";

const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
}).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("customer");
    const { id } = await context.params;
    let body = "";
    let attachment: { data: Uint8Array; name: string; type: string } | undefined;
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > 5 * 1024 * 1024 + 128 * 1024) {
        return Response.json({ error: "Attachment must be 5 MB or smaller" }, { status: 413 });
      }
      const form = await request.formData();
      const rawBody = form.get("body");
      body = typeof rawBody === "string" ? rawBody.trim() : "";
      try {
        attachment = await readConversationAttachment(form.get("attachment"));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invalid attachment";
        return Response.json({ error: message }, { status: message.includes("5 MB") ? 413 : 400 });
      }
      if (!body && !attachment) {
        return Response.json({ error: "A message or attachment is required" }, { status: 400 });
      }
      if (body.length > 4000) {
        return Response.json({ error: "Message must be 4,000 characters or fewer" }, { status: 400 });
      }
    } else {
      const parsed = await parseJsonRequest(request, messageSchema);
      if (!parsed.success) return parsed.response;
      body = parsed.data.body;
    }
    const sent = await addCustomerConversationMessage(id, { body, attachment });
    if (!sent) {
      return Response.json({ error: "Conversation not found or closed" }, { status: 404 });
    }
    return Response.json({ sent: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to send customer message", "Message could not be sent");
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserRole("customer");
    const { id } = await context.params;
    const beforeMessageId = new URL(_request.url).searchParams.get("before");
    const updates = beforeMessageId
      ? await getCustomerConversationHistory(id, beforeMessageId)
      : await getCustomerConversationUpdates(id);
    if (!updates) return Response.json({ error: "Conversation not found" }, { status: 404 });
    return Response.json(updates, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load customer messages", "Conversation updates could not be loaded");
  }
}
