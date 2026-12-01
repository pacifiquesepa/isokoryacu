ALTER TABLE "SystemSettings"
ADD COLUMN "headingFontFamily" VARCHAR(40) NOT NULL DEFAULT 'Geist',
ADD COLUMN "lineHeight" VARCHAR(12) NOT NULL DEFAULT 'normal',
ADD COLUMN "headingScale" VARCHAR(12) NOT NULL DEFAULT 'balanced';
