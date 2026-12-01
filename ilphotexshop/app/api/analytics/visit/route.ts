import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/authorization";
import { checkProductListingLimit, getClientIp } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { isTrackableWebsitePath } from "@/lib/validation/website-analytics";

export async function POST(request: Request) {
  const ipAddress = getClientIp(
    request.headers.get("x-real-ip"),
    request.headers.get("x-forwarded-for"),
  );
  const limit = await checkProductListingLimit(`site-visit:${ipAddress}`);
  if (!limit.allowed) return rateLimitResponse(limit, "website analytics");

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ error: "Expected JSON" }, { status: 415 });
  }

  let body: { path?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.path !== "string") {
    return Response.json({ error: "Invalid path" }, { status: 400 });
  }

  const path = body.path.trim();
  if (path.length > 2048 || !isTrackableWebsitePath(path)) {
    return Response.json({ error: "Invalid path" }, { status: 400 });
  }

  const userAgent = request.headers.get("user-agent") ?? "unknown";

  const hashSecret = process.env.NEXTAUTH_SECRET;
  if (!hashSecret) {
    return Response.json(
      { error: "Website analytics is not configured" },
      { status: 503 },
    );
  }
  const visitorHash = createHmac("sha256", hashSecret)
    .update(`${ipAddress}\0${userAgent}`)
    .digest("hex");
  const referrer = request.headers.get("referer");
  let referrerHost: string | null = null;
  if (referrer) {
    try {
      referrerHost = new URL(referrer).hostname.slice(0, 253);
    } catch {
      referrerHost = null;
    }
  }

  const user = await getAuthenticatedUser();
  await prisma.websiteVisit.create({
    data: {
      path,
      visitorHash,
      referrerHost,
      userId: user?.id ?? null,
    },
  });

  return Response.json(
    { recorded: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
