import { getCustomerConversationAttachment } from "@/lib/data-access/customer-messages";
import { apiErrorResponse } from "@/lib/http/api-error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; messageId: string }> },
) {
  try {
    const { id, messageId } = await context.params;
    const attachment = await getCustomerConversationAttachment(id, messageId);
    if (!attachment) return new Response("Not found", { status: 404 });
    return new Response(attachment.attachmentData, {
      headers: {
        "Content-Type": attachment.attachmentType!,
        "Content-Disposition": `inline; filename="${encodeURIComponent(attachment.attachmentName!)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load attachment", "Attachment could not be loaded");
  }
}
