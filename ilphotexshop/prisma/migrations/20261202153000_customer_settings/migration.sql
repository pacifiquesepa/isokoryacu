CREATE TABLE "CustomerPreference" (
  "customerId" TEXT NOT NULL,
  "language" VARCHAR(2) NOT NULL DEFAULT 'en',
  "appearance" VARCHAR(20) NOT NULL DEFAULT 'system',
  "notificationEmail" BOOLEAN NOT NULL DEFAULT true,
  "notificationInApp" BOOLEAN NOT NULL DEFAULT true,
  "securityAlertsEmail" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerPreference_pkey" PRIMARY KEY ("customerId")
);

ALTER TABLE "CustomerPreference"
ADD CONSTRAINT "CustomerPreference_customerId_fkey"
FOREIGN KEY ("customerId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "AccountDeletionRequestStatus" AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE "AccountDeletionRequest" (
  "id" VARCHAR(100) NOT NULL,
  "customerId" TEXT NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "status" "AccountDeletionRequestStatus" NOT NULL DEFAULT 'pending',
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AccountDeletionRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AccountDeletionRequest_customerId_status_createdAt_idx"
ON "AccountDeletionRequest"("customerId", "status", "createdAt");

CREATE INDEX "AccountDeletionRequest_status_createdAt_idx"
ON "AccountDeletionRequest"("status", "createdAt");

ALTER TABLE "AccountDeletionRequest"
ADD CONSTRAINT "AccountDeletionRequest_customerId_fkey"
FOREIGN KEY ("customerId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
