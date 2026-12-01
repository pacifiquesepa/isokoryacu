CREATE TYPE "ProductEngagementEventType" AS ENUM (
    'cart_add',
    'cart_remove',
    'wishlist_add',
    'wishlist_remove'
);

CREATE TABLE "ProductEngagementEvent" (
    "id" VARCHAR(100) NOT NULL,
    "productId" VARCHAR(100) NOT NULL,
    "cartSessionId" UUID,
    "orderId" VARCHAR(100),
    "eventType" "ProductEngagementEventType" NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductEngagementEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductEngagementEvent_productId_eventType_createdAt_idx"
    ON "ProductEngagementEvent"("productId", "eventType", "createdAt");
CREATE INDEX "ProductEngagementEvent_cartSessionId_eventType_createdAt_idx"
    ON "ProductEngagementEvent"("cartSessionId", "eventType", "createdAt");
CREATE INDEX "ProductEngagementEvent_orderId_idx"
    ON "ProductEngagementEvent"("orderId");

ALTER TABLE "ProductEngagementEvent"
    ADD CONSTRAINT "ProductEngagementEvent_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductEngagementEvent"
    ADD CONSTRAINT "ProductEngagementEvent_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
