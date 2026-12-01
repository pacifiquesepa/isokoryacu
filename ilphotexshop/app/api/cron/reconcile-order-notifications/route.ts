import { isCronRequestAuthorized, isCronSecretConfigured } from "@/lib/cron-auth";
import { reconcilePendingOrderEmails } from "@/lib/notifications/vercel-email-queue";

export const maxDuration = 30;

async function reconcile(request: Request) {
  if (!isCronSecretConfigured()) {
    return Response.json(
      { error: "Notification recovery is not configured" },
      { status: 503 },
    );
  }
  if (!isCronRequestAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await reconcilePendingOrderEmails();
    return Response.json(result, {
      status: result.failed > 0 ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not reconcile pending order emails", error);
    return Response.json(
      { error: "Pending order emails could not be reconciled" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return reconcile(request);
}

export async function POST(request: Request) {
  return reconcile(request);
}
