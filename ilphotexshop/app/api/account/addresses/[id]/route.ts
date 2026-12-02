import { z } from "zod";
import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { customerAddressSchema } from "@/lib/validation/customer-address";
import {
  deleteCustomerAddress,
  saveCustomerAddress,
  setCustomerDefaultAddress,
} from "@/lib/data-access/customer-addresses";

const actionSchema = z
  .object({
    action: z.enum(["set-default"]),
  })
  .strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid address" }, { status: 400 });
    const body = await request.clone().json().catch(() => null) as
      | { action?: string }
      | null;
    if (body?.action) {
      const action = actionSchema.safeParse(body);
      if (!action.success) return Response.json({ error: "Invalid address action" }, { status: 400 });
      await setCustomerDefaultAddress(customer, parsedId.data);
      return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    }
    const form = await parseJsonRequest(request, customerAddressSchema);
    if (!form.success) return form.response;
    const address = await saveCustomerAddress(customer, form.data, parsedId.data);
    return Response.json({ address }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update customer address", "Address could not be updated");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireUserRole("customer");
    const { id } = await context.params;
    const parsedId = z.string().trim().min(1).max(100).safeParse(id);
    if (!parsedId.success) return Response.json({ error: "Invalid address" }, { status: 400 });
    await deleteCustomerAddress(customer, parsedId.data);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to delete customer address", "Address could not be deleted");
  }
}
