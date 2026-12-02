ALTER TABLE "MerchantFinancialProfile"
ADD COLUMN IF NOT EXISTS "bankBranch" VARCHAR(160);

ALTER TABLE "MerchantFinancialChangeRequest"
ADD COLUMN IF NOT EXISTS "bankBranch" VARCHAR(160);
