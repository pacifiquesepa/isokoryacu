CREATE TYPE "MerchantFulfillmentEventType" AS ENUM (
  'order_placed',
  'existing_status_imported',
  'confirmed',
  'processing',
  'ready_for_delivery',
  'shipped',
  'delivered',
  'cancelled',
  'customer_confirmed'
);

CREATE TABLE "MerchantOrderFulfillmentEvent" (
  "id" VARCHAR(100) NOT NULL,
  "fulfillmentId" VARCHAR(100) NOT NULL,
  "actorId" TEXT,
  "eventType" "MerchantFulfillmentEventType" NOT NULL,
  "note" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MerchantOrderFulfillmentEvent_pkey" PRIMARY KEY ("id")
);

INSERT INTO "MerchantOrderFulfillmentEvent" (
  "id", "fulfillmentId", "eventType", "note", "createdAt"
)
SELECT
  'history_' || md5(f."id" || ':timeline-launch'),
  f."id",
  'existing_status_imported'::"MerchantFulfillmentEventType",
  'Status at timeline launch: ' || f."status"::TEXT || '. Earlier fulfillment events are unavailable.',
  CURRENT_TIMESTAMP
FROM "MerchantOrderFulfillment" f;

CREATE INDEX "MerchantOrderFulfillmentEvent_fulfillmentId_createdAt_idx"
  ON "MerchantOrderFulfillmentEvent"("fulfillmentId", "createdAt");
CREATE INDEX "MerchantOrderFulfillmentEvent_actorId_createdAt_idx"
  ON "MerchantOrderFulfillmentEvent"("actorId", "createdAt");

ALTER TABLE "MerchantOrderFulfillmentEvent"
  ADD CONSTRAINT "MerchantOrderFulfillmentEvent_fulfillmentId_fkey"
  FOREIGN KEY ("fulfillmentId") REFERENCES "MerchantOrderFulfillment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MerchantOrderFulfillmentEvent"
  ADD CONSTRAINT "MerchantOrderFulfillmentEvent_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
