import { authorizationErrorResponse } from "@/lib/authorization";
import { recordApplicationError } from "@/lib/application-error-log";

export function apiErrorResponse(
  error: unknown,
  logMessage: string,
  publicMessage: string,
) {
  const authorizationResponse = authorizationErrorResponse(error);
  if (authorizationResponse) return authorizationResponse;

  console.error(logMessage, error);
  void recordApplicationError({
    source: "api",
    message: logMessage,
    detail: {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : String(error),
    },
  });
  return Response.json({ error: publicMessage }, { status: 500 });
}
