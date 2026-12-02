import { z } from "zod";
import { revalidatePath } from "next/cache";
import { authorizationErrorResponse, requireSuperAdminOnlyUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { parseJsonRequest } from "@/lib/http/parse-json-request";
import {
  getSecuritySystemSettings,
  updateSecuritySystemSettings,
} from "@/lib/data-access/super-admin-settings";
import { publishDueScheduledProducts } from "@/lib/data-access/products";

const maintenanceActionSchema = z
  .object({
    action: z.enum([
      "scheduled-publish",
      "maintenance-enable",
      "maintenance-disable",
    ]),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const admin = await requireSuperAdminOnlyUser();
    const body = await parseJsonRequest(request, maintenanceActionSchema);
    if (!body.success) return body.response;

    if (body.data.action === "scheduled-publish") {
      if (
        !process.env.NEXTAUTH_URL ||
        !process.env.CRON_SECRET ||
        process.env.CRON_SECRET.length < 32
      ) {
        return Response.json(
          { error: "Scheduled publishing is not configured" },
          { status: 400 },
        );
      }
      const published = await publishDueScheduledProducts();
      revalidatePath("/");
      revalidatePath("/super-admin/products/scheduled-products");
      revalidatePath("/super-admin/monitoring/maintenance-tools");
      revalidatePath("/super-admin/monitoring/background-jobs");
      return Response.json({
        notice: `${published} due scheduled product(s) published.`,
      });
    }

    const security = await getSecuritySystemSettings();
    const maintenanceMode =
      body.data.action === "maintenance-enable";
    const updated = await updateSecuritySystemSettings(admin.id, {
      maintenanceMode,
      maintenanceMessage: security.maintenanceMessage,
      passwordMinLength: security.passwordMinLength,
      sessionLifetimeHours: security.sessionLifetimeHours,
      loginMaxAttempts: security.loginMaxAttempts,
    });
    revalidatePath("/maintenance");
    revalidatePath("/super-admin/monitoring/maintenance-tools");
    revalidatePath("/super-admin/settings/security");
    revalidatePath("/");
    return Response.json({
      notice: maintenanceMode
        ? "Maintenance mode enabled."
        : "Maintenance mode disabled.",
      settings: updated,
    });
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to run maintenance action",
        "Maintenance action could not be completed",
      )
    );
  }
}
