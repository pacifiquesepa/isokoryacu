CREATE TYPE "MerchantFulfillmentStatus" AS ENUM (
  'pending',
  'confirmed',
  'processing',
  'ready_for_delivery',
  'shipped',
  'delivered',
  'cancelled'
);

CREATE TABLE "MerchantOrderFulfillment" (
  "id" VARCHAR(100) NOT NULL,
  "orderId" VARCHAR(100) NOT NULL,
  "sellerId" TEXT NOT NULL,
  "status" "MerchantFulfillmentStatus" NOT NULL DEFAULT 'pending',
  "carrier" VARCHAR(160),
  "trackingNumber" VARCHAR(160),
  "shippedAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "notes" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MerchantOrderFulfillment_pkey" PRIMARY KEY ("id")
);

INSERT INTO "MerchantOrderFulfillment" (
  "id", "orderId", "sellerId", "status", "createdAt", "updatedAt"
)
SELECT
  'fulfillment_' || md5(oi."orderId" || ':' || oi."sellerId"),
  oi."orderId",
  oi."sellerId",
  CASE o."status"::TEXT
    WHEN 'confirmed' THEN 'confirmed'::"MerchantFulfillmentStatus"
    WHEN 'processing' THEN 'processing'::"MerchantFulfillmentStatus"
    WHEN 'shipped' THEN 'shipped'::"MerchantFulfillmentStatus"
    WHEN 'delivered' THEN 'delivered'::"MerchantFulfillmentStatus"
    WHEN 'fulfilled' THEN 'delivered'::"MerchantFulfillmentStatus"
    WHEN 'cancelled' THEN 'cancelled'::"MerchantFulfillmentStatus"
    ELSE 'pending'::"MerchantFulfillmentStatus"
  END,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "OrderItem" oi
JOIN "Order" o ON o."id" = oi."orderId"
WHERE oi."sellerId" IS NOT NULL
GROUP BY oi."orderId", oi."sellerId", o."status";

CREATE UNIQUE INDEX "MerchantOrderFulfillment_orderId_sellerId_key"
  ON "MerchantOrderFulfillment"("orderId", "sellerId");
CREATE INDEX "MerchantOrderFulfillment_sellerId_status_createdAt_idx"
  ON "MerchantOrderFulfillment"("sellerId", "status", "createdAt");

ALTER TABLE "MerchantOrderFulfillment"
  ADD CONSTRAINT "MerchantOrderFulfillment_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MerchantOrderFulfillment"
  ADD CONSTRAINT "MerchantOrderFulfillment_sellerId_fkey"
  FOREIGN KEY ("sellerId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
