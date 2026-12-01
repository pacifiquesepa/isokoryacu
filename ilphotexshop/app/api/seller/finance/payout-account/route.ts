import {
  authorizationErrorResponse,
  requireAuthenticatedUser,
  requireMerchantWorkspaceUser,
} from "@/lib/authorization";
import {
  MerchantFinancialChangeAuthenticatorRequiredError,
  createMerchantFinancialChangeRequest,
  MerchantFinancialChangeConflictError,
  MerchantFinancialChangeVerificationError,
} from "@/lib/data-access/merchant-finance";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkSellerProfileMutationLimit } from "@/lib/rate-limit";
import { merchantFinancialChangeSubmissionSchema } from "@/lib/validation/merchant-finance";

export async function POST(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const seller = await requireMerchantWorkspaceUser("finance.manage");
    if (user.id !== seller.id) {
      return Response.json(
        { error: "Only the shop owner can change payout account details." },
        { status: 403 },
      );
    }
    const limit = await checkSellerProfileMutationLimit(seller.id);
    if (!limit.allowed) return rateLimitResponse(limit, "payout account change");
    const body = await parseJsonRequest(
      request,
      merchantFinancialChangeSubmissionSchema,
    );
    if (!body.success) return body.response;
    const { password, authenticatorCode, ...changeInput } = body.data;
    const change = await createMerchantFinancialChangeRequest(
      seller,
      changeInput,
      { password, authenticatorCode },
    );
    return Response.json(change, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof MerchantFinancialChangeConflictError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof MerchantFinancialChangeAuthenticatorRequiredError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof MerchantFinancialChangeVerificationError) {
      return Response.json({ error: error.message }, { status: 422 });
    }
    const authorizationResponse = authorizationErrorResponse(error);
    if (authorizationResponse) return authorizationResponse;
    return apiErrorResponse(error, "Failed to request payout account change", "Payout account change could not be submitted");
  }
}
