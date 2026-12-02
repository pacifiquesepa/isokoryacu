CREATE TYPE "OrderNotificationRecipientType" AS ENUM ('customer', 'merchant');

ALTER TABLE "OrderNotification"
ADD COLUMN "merchantId" TEXT,
ADD COLUMN "recipientType" "OrderNotificationRecipientType" NOT NULL DEFAULT 'customer',
ADD COLUMN "recipientKey" VARCHAR(100) NOT NULL DEFAULT 'customer';

DROP INDEX IF EXISTS "OrderNotification_orderId_channel_eventType_key";

CREATE UNIQUE INDEX "OrderNotification_orderId_channel_eventType_recipientKey_key"
ON "OrderNotification"("orderId", "channel", "eventType", "recipientKey");

CREATE INDEX "OrderNotification_merchantId_channel_createdAt_idx"
ON "OrderNotification"("merchantId", "channel", "createdAt");

ALTER TABLE "OrderNotification"
ADD CONSTRAINT "OrderNotification_merchantId_fkey"
FOREIGN KEY ("merchantId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
