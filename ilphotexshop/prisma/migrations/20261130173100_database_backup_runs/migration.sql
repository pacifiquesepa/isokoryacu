CREATE TABLE "DatabaseBackupRun" (
    "id" VARCHAR(100) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "trigger" VARCHAR(20) NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "sizeBytes" BIGINT,
    "reference" VARCHAR(500),
    "error" VARCHAR(1000),
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT,

    CONSTRAINT "DatabaseBackupRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DatabaseBackupRun_status_startedAt_idx"
ON "DatabaseBackupRun"("status", "startedAt");
CREATE INDEX "DatabaseBackupRun_startedAt_idx"
ON "DatabaseBackupRun"("startedAt");
