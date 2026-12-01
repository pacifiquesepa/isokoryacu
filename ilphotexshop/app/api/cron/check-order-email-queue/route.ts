import { randomUUID } from "node:crypto";
import { send } from "@vercel/queue";
import { isCronRequestAuthorized, isCronSecretConfigured } from "@/lib/cron-auth";
import { ORDER_NOTIFICATION_TOPIC } from "@/lib/notifications/vercel-email-queue";
import { redis, redisKeys } from "@/lib/redis";

export const maxDuration = 20;

export async function POST(request: Request) {
  if (!isCronSecretConfigured()) {
    return Response.json(
      { error: "Queue healthcheck is not configured" },
      { status: 503 },
    );
  }
  if (!isCronRequestAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!redis) {
    return Response.json(
      { error: "Redis is required to verify queue processing" },
      { status: 503 },
    );
  }

  const checkId = randomUUID();
  const checkKey = redisKeys.orderNotificationQueueHealthcheck(checkId);
  try {
    await send(
      ORDER_NOTIFICATION_TOPIC,
      { type: "healthcheck", checkId },
      {
        idempotencyKey: `healthcheck:${checkId}`,
        region: process.env.VERCEL_REGION || "iad1",
      },
    );

    const deadline = Date.now() + 8_000;
    while (Date.now() < deadline) {
      const processedAt = await redis.get<string>(checkKey);
      if (typeof processedAt === "string") {
        return Response.json(
          { status: "processed", processedAt },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return Response.json(
      { status: "queued", processed: false },
      { status: 504, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not verify Vercel Queue email processing", error);
    return Response.json(
      { error: "Queue healthcheck could not be completed" },
      { status: 502 },
    );
  }
}
