import "server-only";

import { requireSuperAdminPageUser } from "@/lib/authorization";
import { getOrderNotificationOutboxStatus } from "@/lib/notifications/order-notification-delivery";
import { checkRedisHealth } from "@/lib/rate-limit";
import { getScheduledProductsWorkerStatus } from "@/lib/scheduled-products/worker-status";

export async function getSuperAdminRedisMonitoring() {
  await requireSuperAdminPageUser("/super-admin/monitoring/redis-monitoring");
  const [health, notificationOutbox, scheduledProductsWorker] = await Promise.all([
    checkRedisHealth(),
    getOrderNotificationOutboxStatus(),
    getScheduledProductsWorkerStatus(),
  ]);
  return {
    checkedAt: new Date(),
    ...health,
    notificationOutbox,
    scheduledProductsWorker,
  };
}
