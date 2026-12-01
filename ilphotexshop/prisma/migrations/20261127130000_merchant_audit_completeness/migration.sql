CREATE TABLE "MerchantActivityAudit" (
    "id" VARCHAR(100) NOT NULL,
    "merchantId" TEXT,
    "actorId" TEXT NOT NULL,
    "entityType" VARCHAR(40) NOT NULL,
    "entityId" VARCHAR(100),
    "entityLabel" VARCHAR(200) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MerchantActivityAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MerchantActivityAudit_merchantId_createdAt_idx" ON "MerchantActivityAudit"("merchantId", "createdAt");
CREATE INDEX "MerchantActivityAudit_actorId_createdAt_idx" ON "MerchantActivityAudit"("actorId", "createdAt");
CREATE INDEX "MerchantActivityAudit_entityType_createdAt_idx" ON "MerchantActivityAudit"("entityType", "createdAt");
CREATE INDEX "MerchantActivityAudit_action_createdAt_idx" ON "MerchantActivityAudit"("action", "createdAt");

ALTER TABLE "MerchantActivityAudit"
ADD CONSTRAINT "MerchantActivityAudit_merchantId_fkey"
FOREIGN KEY ("merchantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "MerchantActivityAudit"
ADD CONSTRAINT "MerchantActivityAudit_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
