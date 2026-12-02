CREATE TABLE "CustomerCartItem" (
  "customerId" TEXT NOT NULL,
  "productId" VARCHAR(100) NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "isSavedForLater" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerCartItem_pkey" PRIMARY KEY ("customerId", "productId"),
  CONSTRAINT "CustomerCartItem_quantity_check" CHECK ("quantity" BETWEEN 1 AND 100)
);

CREATE TABLE "MerchantSubOrder" (
  "id" VARCHAR(100) NOT NULL,
  "orderId" VARCHAR(100) NOT NULL,
  "sellerId" TEXT NOT NULL,
  "subtotal" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MerchantSubOrder_subtotal_check" CHECK ("subtotal" >= 0),
  CONSTRAINT "MerchantSubOrder_pkey" PRIMARY KEY ("id")
);

INSERT INTO "MerchantSubOrder" ("id", "orderId", "sellerId", "subtotal", "createdAt")
SELECT fulfillment."id",
       fulfillment."orderId",
       fulfillment."sellerId",
       COALESCE(SUM(item."lineTotal"), 0)::INTEGER,
       fulfillment."createdAt"
FROM "MerchantOrderFulfillment" AS fulfillment
LEFT JOIN "OrderItem" AS item
  ON item."orderId" = fulfillment."orderId"
  AND item."sellerId" = fulfillment."sellerId"
GROUP BY fulfillment."id", fulfillment."orderId", fulfillment."sellerId", fulfillment."createdAt";

ALTER TABLE "OrderItem"
  ADD COLUMN "subOrderId" VARCHAR(100);

ALTER TABLE "MerchantOrderFulfillment"
  ADD COLUMN "subOrderId" VARCHAR(100);

UPDATE "OrderItem" AS item
SET "subOrderId" = subOrder."id"
FROM "MerchantSubOrder" AS subOrder
WHERE item."orderId" = subOrder."orderId"
  AND item."sellerId" = subOrder."sellerId";

UPDATE "MerchantOrderFulfillment" AS fulfillment
SET "subOrderId" = subOrder."id"
FROM "MerchantSubOrder" AS subOrder
WHERE fulfillment."orderId" = subOrder."orderId"
  AND fulfillment."sellerId" = subOrder."sellerId";

CREATE INDEX "CustomerCartItem_customerId_isSavedForLater_updatedAt_idx"
  ON "CustomerCartItem"("customerId", "isSavedForLater", "updatedAt");
CREATE INDEX "CustomerCartItem_productId_idx"
  ON "CustomerCartItem"("productId");
CREATE UNIQUE INDEX "MerchantSubOrder_orderId_sellerId_key"
  ON "MerchantSubOrder"("orderId", "sellerId");
CREATE INDEX "MerchantSubOrder_sellerId_createdAt_idx"
  ON "MerchantSubOrder"("sellerId", "createdAt");
CREATE INDEX "OrderItem_subOrderId_idx"
  ON "OrderItem"("subOrderId");
CREATE UNIQUE INDEX "MerchantOrderFulfillment_subOrderId_key"
  ON "MerchantOrderFulfillment"("subOrderId");

ALTER TABLE "CustomerCartItem"
  ADD CONSTRAINT "CustomerCartItem_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerCartItem"
  ADD CONSTRAINT "CustomerCartItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MerchantSubOrder"
  ADD CONSTRAINT "MerchantSubOrder_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MerchantSubOrder"
  ADD CONSTRAINT "MerchantSubOrder_sellerId_fkey"
  FOREIGN KEY ("sellerId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_subOrderId_fkey"
  FOREIGN KEY ("subOrderId") REFERENCES "MerchantSubOrder"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MerchantOrderFulfillment"
  ADD CONSTRAINT "MerchantOrderFulfillment_subOrderId_fkey"
  FOREIGN KEY ("subOrderId") REFERENCES "MerchantSubOrder"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
