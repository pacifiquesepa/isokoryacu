CREATE TYPE "ProductCondition" AS ENUM ('new', 'used');

ALTER TABLE "Product"
ADD COLUMN "condition" "ProductCondition" NOT NULL DEFAULT 'new',
ADD COLUMN "deliveryInformation" VARCHAR(2000),
ADD COLUMN "scheduledTimezone" VARCHAR(64);

UPDATE "Product"
SET "scheduledTimezone" = 'Africa/Kigali'
WHERE "scheduledAt" IS NOT NULL;
