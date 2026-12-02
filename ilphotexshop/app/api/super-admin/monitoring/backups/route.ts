import { authorizationErrorResponse, requireSuperAdminOnlyUser } from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function POST() {
  try {
    const admin = await requireSuperAdminOnlyUser();
    const webhookUrl = process.env.DATABASE_BACKUP_WEBHOOK_URL;
    const secret = process.env.DATABASE_BACKUP_WEBHOOK_SECRET;
    if (!webhookUrl || !secret) {
      return Response.json(
        { error: "Database backup provider is not configured" },
        { status: 400 },
      );
    }

    const run = await prisma.databaseBackupRun.create({
      data: {
        status: "running",
        trigger: "manual",
        provider: "external-webhook",
        createdById: admin.id,
      },
    });

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${secret}`,
        },
        body: JSON.stringify({
          runId: run.id,
          trigger: "manual",
          requestedById: admin.id,
        }),
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            status?: string;
            reference?: string;
            sizeBytes?: number;
            error?: string;
          }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error || `Backup provider returned HTTP ${response.status}`);
      }
      const completed = await prisma.databaseBackupRun.update({
        where: { id: run.id },
        data: {
          status: payload?.status === "failed" ? "failed" : "completed",
          reference: payload?.reference?.slice(0, 500) ?? null,
          sizeBytes:
            typeof payload?.sizeBytes === "number" &&
            Number.isSafeInteger(payload.sizeBytes) &&
            payload.sizeBytes >= 0
              ? payload.sizeBytes
              : null,
          error: payload?.status === "failed"
            ? payload.error?.slice(0, 1000) ?? "Backup provider reported failure"
            : null,
          completedAt: new Date(),
        },
      });
      revalidatePath("/super-admin/monitoring/database-backups");
      revalidatePath("/super-admin/monitoring/backup-history");
      return Response.json({ run: completed });
    } catch (providerError) {
      await prisma.databaseBackupRun.update({
        where: { id: run.id },
        data: {
          status: "failed",
          error:
            providerError instanceof Error
              ? providerError.message.slice(0, 1000)
              : "External backup provider failed",
          completedAt: new Date(),
        },
      });
      throw providerError;
    }
  } catch (error) {
    return (
      authorizationErrorResponse(error) ??
      apiErrorResponse(
        error,
        "Failed to trigger database backup",
        "Database backup could not be started",
      )
    );
  }
}
