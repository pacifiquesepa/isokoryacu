CREATE TABLE "SuperAdminPreference" (
    "superAdminId" TEXT NOT NULL,
    "notificationEmail" BOOLEAN NOT NULL DEFAULT true,
    "notificationInApp" BOOLEAN NOT NULL DEFAULT true,
    "securityAlertsEmail" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SuperAdminPreference_pkey" PRIMARY KEY ("superAdminId")
);

ALTER TABLE "SuperAdminPreference"
ADD CONSTRAINT "SuperAdminPreference_superAdminId_fkey"
FOREIGN KEY ("superAdminId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
