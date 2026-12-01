import { getSuperAdminConversationAttachment } from "@/lib/data-access/super-admin-communication";
import { apiErrorResponse } from "@/lib/http/api-error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; messageId: string }> },
) {
  try {
    const { id, messageId } = await context.params;
    const attachment = await getSuperAdminConversationAttachment(id, messageId);
    if (!attachment || !attachment.attachmentData || !attachment.attachmentName || !attachment.attachmentType) {
      return Response.json({ error: "Attachment not found" }, { status: 404 });
    }
    const safeName = attachment.attachmentName.replace(/["\\\r\n]/g, "_");
    const disposition = attachment.attachmentType.startsWith("image/")
      ? "inline"
      : "attachment";
    return new Response(new Uint8Array(attachment.attachmentData), {
      headers: {
        "Content-Type": attachment.attachmentType,
        "Content-Length": String(attachment.attachmentData.byteLength),
        "Content-Disposition": `${disposition}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(attachment.attachmentName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load conversation attachment", "Attachment could not be loaded");
  }
}
