CREATE TABLE "ApplicationErrorLog" (
    "id" VARCHAR(100) NOT NULL,
    "source" VARCHAR(80) NOT NULL,
    "level" VARCHAR(20) NOT NULL DEFAULT 'error',
    "message" VARCHAR(1000) NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationErrorLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ApplicationErrorLog_level_createdAt_idx"
ON "ApplicationErrorLog"("level", "createdAt");
CREATE INDEX "ApplicationErrorLog_source_createdAt_idx"
ON "ApplicationErrorLog"("source", "createdAt");
