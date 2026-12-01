import "server-only";

import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

const isRedisConfigured = Boolean(
  process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN,
);

export const redis = isRedisConfigured ? Redis.fromEnv() : null;

export const redisKeys = {
  superAdminDashboardSummary: (utcDate: string) =>
    `ilphotox:cache:super-admin-dashboard:${utcDate}`,
  securitySession: (token: string) =>
    `ilphotox:session:${createHash("sha256").update(token).digest("hex")}`,
  scheduledProductsWorkerHeartbeat:
    "ilphotox:worker:scheduled-products:heartbeat",
  orderNotificationQueueHealthcheck: (checkId: string) =>
    `ilphotox:queue:order-notifications:healthcheck:${checkId}`,
};
