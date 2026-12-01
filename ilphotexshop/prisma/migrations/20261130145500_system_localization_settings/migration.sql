ALTER TABLE "SystemSettings"
ADD COLUMN "supportedLocales" JSONB NOT NULL DEFAULT '["en","fr","rw"]'::jsonb,
ADD COLUMN "localeSelectorEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "numberLocale" VARCHAR(10) NOT NULL DEFAULT 'en-RW';
