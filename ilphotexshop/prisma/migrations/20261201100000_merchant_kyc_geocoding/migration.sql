ALTER TYPE "MerchantKycAuditAction" ADD VALUE 'geocoding_requested';

ALTER TABLE "MerchantKyc"
  ADD COLUMN "geocodedAddress" VARCHAR(500),
  ADD COLUMN "geocodedLatitude" DOUBLE PRECISION,
  ADD COLUMN "geocodedLongitude" DOUBLE PRECISION,
  ADD COLUMN "geocodedAt" TIMESTAMP(3);
