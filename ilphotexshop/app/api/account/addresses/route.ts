import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { customerAddressSchema } from "@/lib/validation/customer-address";
import {
  getCustomerAddresses,
  saveCustomerAddress,
} from "@/lib/data-access/customer-addresses";

export async function GET() {
  try {
    const customer = await requireUserRole("customer");
    const addresses = await getCustomerAddresses(customer);
    return Response.json({ addresses }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load customer addresses", "Addresses could not be loaded");
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const body = await parseJsonRequest(request, customerAddressSchema);
    if (!body.success) return body.response;
    const address = await saveCustomerAddress(customer, body.data);
    return Response.json({ address }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create customer address", "Address could not be saved");
  }
}
