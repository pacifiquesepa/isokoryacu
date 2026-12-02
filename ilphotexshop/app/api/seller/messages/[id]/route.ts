import { z } from "zod";
import {
  addMerchantConversationMessage,
  getMerchantConversationHistory,
  getMerchantConversationUpdates,
} from "@/lib/data-access/merchant-portal";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
  requireMerchantWorkspaceUser,
} from "@/lib/authorization";
import { readConversationAttachment } from "@/lib/http/conversation-attachment";

const messageSchema = z
  .object({ body: z.string().trim().min(1).max(4000) })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireMerchantWorkspaceUser("messages.manage");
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
      const body = await parseJsonRequest(request, messageSchema);
      if (!body.success) return body.response;
      messageBody = body.data.body;
    }
    const changed = await addMerchantConversationMessage(id, {
      body: messageBody,
      attachment,
    });
    if (!changed) return Response.json({ error: "Conversation not found or closed" }, { status: 404 });
    return Response.json({ sent: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to send merchant message", "Message could not be sent");
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireMerchantWorkspacePermission("messages.view");
    await requireMerchantPageUser("/merchant/messages");
    const { id } = await context.params;
    const beforeMessageId = new URL(_request.url).searchParams.get("before");
    const updates = beforeMessageId
      ? await getMerchantConversationHistory(id, beforeMessageId)
      : await getMerchantConversationUpdates(id);
    if (!updates) return Response.json({ error: "Conversation not found" }, { status: 404 });
    return Response.json(updates, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load conversation updates", "Conversation updates could not be loaded");
  }
}
