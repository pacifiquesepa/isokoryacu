CREATE TABLE "SystemSettings" (
    "id" VARCHAR(32) NOT NULL DEFAULT 'default',
    "systemName" VARCHAR(100) NOT NULL DEFAULT 'ILPhotoX Shop',
    "defaultLocale" VARCHAR(2) NOT NULL DEFAULT 'en',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Africa/Kigali',
    "currency" CHAR(3) NOT NULL DEFAULT 'RWF',
    "dateFormat" VARCHAR(20) NOT NULL DEFAULT 'DD/MM/YYYY',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SystemSettingAudit" (
    "id" VARCHAR(100) NOT NULL,
    "actorId" TEXT NOT NULL,
    "section" VARCHAR(40) NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemSettingAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SystemSettingAudit_section_createdAt_idx" ON "SystemSettingAudit"("section", "createdAt");
CREATE INDEX "SystemSettingAudit_actorId_createdAt_idx" ON "SystemSettingAudit"("actorId", "createdAt");

ALTER TABLE "SystemSettingAudit"
ADD CONSTRAINT "SystemSettingAudit_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
