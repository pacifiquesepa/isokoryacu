import { revalidatePath } from "next/cache";
import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { createCommunicationConversation } from "@/lib/data-access/super-admin-communication";
import { checkMerchantConversationWriteLimit } from "@/lib/rate-limit";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const merchantConversationSchema = z.object({
  merchantId: z.string().trim().min(1).max(100).optional(),
  productId: z.string().trim().min(1).max(100).optional(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(3).max(4000),
}).strict().refine(
  ({ merchantId, productId }) => Boolean(merchantId) !== Boolean(productId),
  { message: "Choose either a merchant or a product", path: ["productId"] },
);

export async function POST(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const body = await parseJsonRequest(request, merchantConversationSchema);
    if (!body.success) return body.response;

    let merchantId = body.data.merchantId;
    let subject = body.data.subject;
    let message = body.data.message;
    if (body.data.productId) {
      const limit = await checkMerchantConversationWriteLimit(customer.id);
      if (!limit.allowed) {
        return rateLimitResponse(limit, "merchant conversation");
      }
      const product = await prisma.product.findFirst({
        where: {
          id: body.data.productId,
          isPublished: true,
          minimumPrice: { not: null },
          maximumPrice: { not: null },
        },
        select: {
          name: true,
          minimumPrice: true,
          maximumPrice: true,
          owner: {
            select: {
              id: true,
              role: true,
              isActive: true,
              isSuspended: true,
              isAnonymized: true,
            },
          },
        },
      });
      if (
        !product ||
        !product.owner ||
        product.owner.role !== "seller" ||
        !product.owner.isActive ||
        product.owner.isSuspended ||
        product.owner.isAnonymized ||
        product.minimumPrice === null ||
        product.maximumPrice === null
      ) {
        return Response.json({ error: "Quote-only product not found" }, { status: 404 });
      }
      merchantId = product.owner.id;
      subject = `Quote request: ${product.name}`;
      message = `${body.data.message}\n\nProduct: ${product.name}\nListed range: ${product.minimumPrice}–${product.maximumPrice} RWF.`;
    }

    const merchant = merchantId
      ? await prisma.user.findUnique({
          where: { id: merchantId },
          select: {
            id: true,
            role: true,
            isActive: true,
            isSuspended: true,
            isAnonymized: true,
          },
        })
      : null;
    if (
      !merchant ||
      merchant.role !== "seller" ||
      !merchant.isActive ||
      merchant.isSuspended ||
      merchant.isAnonymized
    ) {
      return Response.json({ error: "Merchant not found" }, { status: 404 });
    }
    const conversation = await createCommunicationConversation(customer.id, {
      subject,
      type: "merchant",
      participantIds: [merchant.id],
    });
    await prisma.communicationMessage.create({
      data: {
        conversationId: conversation.id,
        senderId: customer.id,
        body: message,
      },
    });
    await prisma.communicationConversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });
    revalidatePath("/super-admin/communication");
    revalidatePath("/merchant/messages");
    return Response.json({ conversationId: conversation.id }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to start merchant conversation",
      "Message could not be sent",
    );
  }
}
