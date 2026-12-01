CREATE TYPE "MerchantStaffAuditAction_new" AS ENUM (
  'assigned',
  'permissions_updated',
  'suspended',
  'activated',
  'removed',
  'custom_role_created',
  'custom_role_updated',
  'custom_role_deleted'
);

ALTER TABLE "MerchantStaffAudit"
  ALTER COLUMN "action" TYPE "MerchantStaffAuditAction_new"
  USING ("action"::text::"MerchantStaffAuditAction_new");

DROP TYPE "MerchantStaffAuditAction";
ALTER TYPE "MerchantStaffAuditAction_new" RENAME TO "MerchantStaffAuditAction";

ALTER TABLE "MerchantStaff"
  ADD COLUMN "customRoleId" VARCHAR(100);

ALTER TABLE "StaffInvitation"
  ADD COLUMN "customRoleId" VARCHAR(100);

CREATE TABLE "MerchantCustomRole" (
  "id" VARCHAR(100) NOT NULL,
  "merchantId" TEXT NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "permissions" TEXT[] NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MerchantCustomRole_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MerchantCustomRole_merchantId_fkey"
    FOREIGN KEY ("merchantId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MerchantCustomRole_merchantId_name_key"
  ON "MerchantCustomRole"("merchantId", "name");
CREATE UNIQUE INDEX "MerchantCustomRole_merchantId_lower_name_key"
  ON "MerchantCustomRole"("merchantId", LOWER("name"));
CREATE INDEX "MerchantCustomRole_merchantId_createdAt_idx"
  ON "MerchantCustomRole"("merchantId", "createdAt");
CREATE INDEX "MerchantStaff_customRoleId_idx"
  ON "MerchantStaff"("customRoleId");

ALTER TABLE "MerchantStaff"
  ADD CONSTRAINT "MerchantStaff_customRoleId_fkey"
  FOREIGN KEY ("customRoleId") REFERENCES "MerchantCustomRole"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffInvitation"
  ADD CONSTRAINT "StaffInvitation_customRoleId_fkey"
  FOREIGN KEY ("customRoleId") REFERENCES "MerchantCustomRole"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
