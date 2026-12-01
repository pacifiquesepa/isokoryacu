import "server-only";

import { redis, redisKeys } from "@/lib/redis";

const workerHeartbeatTtlSeconds = 180;
const workerHeartbeatStaleAfterMs = workerHeartbeatTtlSeconds * 1000;

export async function recordScheduledProductsWorkerHeartbeat() {
  if (!redis) return;
  try {
    await redis.set(
      redisKeys.scheduledProductsWorkerHeartbeat,
      new Date().toISOString(),
      { ex: workerHeartbeatTtlSeconds },
    );
  } catch (error) {
    console.error("Could not record scheduled-products worker heartbeat", {
      error: error instanceof Error ? error.name : "Unknown Redis error",
    });
  }
}

export async function getScheduledProductsWorkerStatus() {
  if (!redis) {
    return {
      status: "not-configured" as const,
      lastHeartbeatAt: null,
    };
  }
  try {
    const heartbeat = await redis.get<string>(
      redisKeys.scheduledProductsWorkerHeartbeat,
    );
    if (typeof heartbeat !== "string") {
      return { status: "not-detected" as const, lastHeartbeatAt: null };
    }
    const lastHeartbeatAt = new Date(heartbeat);
    const heartbeatTime = lastHeartbeatAt.getTime();
    if (!Number.isFinite(heartbeatTime)) {
      return { status: "not-detected" as const, lastHeartbeatAt: null };
    }
    return {
      status:
        Date.now() - heartbeatTime <= workerHeartbeatStaleAfterMs
          ? "running" as const
          : "stale" as const,
      lastHeartbeatAt,
    };
  } catch (error) {
    console.error("Could not read scheduled-products worker heartbeat", {
      error: error instanceof Error ? error.name : "Unknown Redis error",
    });
    return { status: "unavailable" as const, lastHeartbeatAt: null };
  }
}
