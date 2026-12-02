import { requireUserRole } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { customerDeleteAccountSchema } from "@/lib/validation/customer-settings";
import {
  createCustomerDeleteRequest,
  CustomerDeleteRequestConflictError,
} from "@/lib/data-access/customer-profile";

export async function POST(request: Request) {
  try {
    const customer = await requireUserRole("customer");
    const body = await parseJsonRequest(request, customerDeleteAccountSchema);
    if (!body.success) return body.response;
    const deletion = await createCustomerDeleteRequest(customer, body.data);
    return Response.json({ deletion }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof CustomerDeleteRequestConflictError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof Error && error.message === "Password is incorrect") {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return apiErrorResponse(error, "Failed to request account deletion", "Delete request could not be submitted");
  }
}
