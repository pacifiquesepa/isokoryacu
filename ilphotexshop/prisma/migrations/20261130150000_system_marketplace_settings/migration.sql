ALTER TABLE "SystemSettings"
ADD COLUMN "merchantRegistrationEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "customerRegistrationEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "productApprovalRequired" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "defaultProductVisibility" VARCHAR(10) NOT NULL DEFAULT 'pending',
ADD COLUMN "productSchedulingEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "reviewsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "cartEnabled" BOOLEAN NOT NULL DEFAULT true;
