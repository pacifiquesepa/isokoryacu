import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createMerchantAdminConversation } from "@/lib/data-access/merchant-portal";
import { requireMerchantWorkspaceUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { checkMerchantConversationWriteLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";

const createSchema = z.object({
  adminId: z.string().trim().min(1).max(100),
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(1).max(4000),
}).strict();

export async function POST(request: Request) {
  try {
    const body = await parseJsonRequest(request, createSchema);
    if (!body.success) return body.response;
    const merchant = await requireMerchantWorkspaceUser("messages.manage");
    const limit = await checkMerchantConversationWriteLimit(merchant.actorId);
    if (!limit.allowed) return rateLimitResponse(limit, "merchant conversation");
    const conversation = await createMerchantAdminConversation(
      body.data.adminId,
      body.data.subject,
      body.data.body,
    );
    if (!conversation) {
      return Response.json({ error: "Admin contact is unavailable" }, { status: 404 });
    }
    revalidatePath("/merchant/messages");
    revalidatePath("/admin/communication/conversations");
    return Response.json({ id: conversation.id }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to start admin conversation",
      "Conversation could not be created",
    );
  }
}
