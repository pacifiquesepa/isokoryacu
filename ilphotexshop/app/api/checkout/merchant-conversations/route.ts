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
  orderId: z.string().trim().min(1).max(100).optional(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(3).max(4000),
}).strict().refine(
  ({ merchantId, productId, orderId }) =>
    productId ? !merchantId && !orderId : Boolean(merchantId),
  { message: "Choose a merchant or a product", path: ["productId"] },
);

export async function POST(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const body = await parseJsonRequest(request, merchantConversationSchema);
    if (!body.success) return body.response;
    const limit = await checkMerchantConversationWriteLimit(customer.id);
    if (!limit.allowed) {
      return rateLimitResponse(limit, "merchant conversation");
    }

    let merchantId = body.data.merchantId;
    let subject = body.data.subject;
    let message = body.data.message;
    let orderId: string | undefined;
    if (body.data.productId) {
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
    } else if (body.data.orderId && merchantId) {
      const order = await prisma.order.findFirst({
        where: {
          id: body.data.orderId,
          customerId: customer.id,
          items: { some: { sellerId: merchantId } },
        },
        select: { id: true },
      });
      if (!order) {
        return Response.json({ error: "Order or merchant not found" }, { status: 404 });
      }
      orderId = order.id;
      subject = `Question about order ${order.id.slice(-8).toUpperCase()}`;
      message = `${body.data.message}\n\nOrder reference: ${order.id}`;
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
      productId: body.data.productId,
      orderId,
      initialMessage: message,
    });
    revalidatePath("/super-admin/communication");
    revalidatePath("/merchant/messages");
    revalidatePath("/account/messages");
    return Response.json({ conversationId: conversation.id }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to start merchant conversation",
      "Message could not be sent",
    );
  }
}
