import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { customerSettingsSchema } from "@/lib/validation/customer-settings";
import {
  getCustomerSettings,
  updateCustomerSettings,
} from "@/lib/data-access/customer-profile";

export async function GET() {
  try {
    const customer = await requireUserRole("customer");
    const settings = await getCustomerSettings(customer);
    return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load customer settings", "Settings could not be loaded");
  }
}

export async function PATCH(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const body = await parseJsonRequest(request, customerSettingsSchema);
    if (!body.success) return body.response;
    await updateCustomerSettings(customer, body.data);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update customer settings", "Settings could not be saved");
  }
}
