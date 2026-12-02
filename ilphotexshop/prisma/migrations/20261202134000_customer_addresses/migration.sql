CREATE TABLE "CustomerAddress" (
  "id" VARCHAR(100) NOT NULL,
  "customerId" TEXT NOT NULL,
  "label" VARCHAR(40) NOT NULL,
  "fullName" VARCHAR(100) NOT NULL,
  "phone" VARCHAR(32) NOT NULL,
  "country" VARCHAR(80) NOT NULL,
  "province" VARCHAR(120) NOT NULL,
  "district" VARCHAR(120) NOT NULL,
  "sector" VARCHAR(120) NOT NULL,
  "cell" VARCHAR(120) NOT NULL,
  "village" VARCHAR(120) NOT NULL,
  "streetAddress" VARCHAR(500) NOT NULL,
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerAddress_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CustomerAddress_customerId_isDefault_idx"
ON "CustomerAddress"("customerId", "isDefault");

CREATE INDEX "CustomerAddress_customerId_createdAt_idx"
ON "CustomerAddress"("customerId", "createdAt");

ALTER TABLE "CustomerAddress"
ADD CONSTRAINT "CustomerAddress_customerId_fkey"
FOREIGN KEY ("customerId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
