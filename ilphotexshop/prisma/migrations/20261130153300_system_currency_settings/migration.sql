ALTER TABLE "SystemSettings"
ADD COLUMN "supportedCurrencies" JSONB NOT NULL DEFAULT '["RWF"]'::jsonb,
ADD COLUMN "decimalPlaces" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "thousandsSeparator" VARCHAR(1) NOT NULL DEFAULT ',',
ADD COLUMN "currencyPosition" VARCHAR(7) NOT NULL DEFAULT 'suffix';
