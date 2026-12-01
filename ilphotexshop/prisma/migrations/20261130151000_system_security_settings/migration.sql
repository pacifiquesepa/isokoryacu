ALTER TABLE "SystemSettings"
ADD COLUMN "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "maintenanceMessage" VARCHAR(500) NOT NULL DEFAULT 'The marketplace is temporarily unavailable.',
ADD COLUMN "passwordMinLength" INTEGER NOT NULL DEFAULT 12,
ADD COLUMN "sessionLifetimeHours" INTEGER NOT NULL DEFAULT 8,
ADD COLUMN "loginMaxAttempts" INTEGER NOT NULL DEFAULT 5;
