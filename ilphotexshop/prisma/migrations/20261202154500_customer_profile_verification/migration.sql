ALTER TABLE "User"
  ADD COLUMN "profileImageData" BYTEA,
  ADD COLUMN "profileImageMime" VARCHAR(32),
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "emailVerificationCodeHash" CHAR(64),
  ADD COLUMN "emailVerificationCodeExpiresAt" TIMESTAMP(3);
