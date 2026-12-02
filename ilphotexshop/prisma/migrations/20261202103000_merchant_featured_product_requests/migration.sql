CREATE TYPE "FeaturedProductRequestStatus" AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE "FeaturedProductRequest" (
    "id" VARCHAR(100) NOT NULL,
    "productId" VARCHAR(100) NOT NULL,
    "merchantId" TEXT NOT NULL,
    "status" "FeaturedProductRequestStatus" NOT NULL DEFAULT 'pending',
    "reason" VARCHAR(1000),
    "reviewNote" VARCHAR(1000),
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeaturedProductRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FeaturedProductRequest_merchantId_status_createdAt_idx"
    ON "FeaturedProductRequest"("merchantId", "status", "createdAt");

CREATE INDEX "FeaturedProductRequest_status_createdAt_idx"
    ON "FeaturedProductRequest"("status", "createdAt");

CREATE INDEX "FeaturedProductRequest_productId_status_idx"
    ON "FeaturedProductRequest"("productId", "status");

CREATE UNIQUE INDEX "FeaturedProductRequest_one_pending_per_product_idx"
    ON "FeaturedProductRequest"("productId")
    WHERE "status" = 'pending';

ALTER TABLE "FeaturedProductRequest"
    ADD CONSTRAINT "FeaturedProductRequest_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FeaturedProductRequest"
    ADD CONSTRAINT "FeaturedProductRequest_merchantId_fkey"
    FOREIGN KEY ("merchantId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FeaturedProductRequest"
    ADD CONSTRAINT "FeaturedProductRequest_reviewedById_fkey"
    FOREIGN KEY ("reviewedById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
