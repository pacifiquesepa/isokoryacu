ALTER TABLE "SystemSettings"
ADD COLUMN "mainLogoUrl" VARCHAR(500) NOT NULL DEFAULT '/ilphotox-shop-logo.png',
ADD COLUMN "darkLogoUrl" VARCHAR(500) NOT NULL DEFAULT '/ilphotox-shop-logo.png',
ADD COLUMN "faviconUrl" VARCHAR(500) NOT NULL DEFAULT '/favicon.ico',
ADD COLUMN "loginLogoUrl" VARCHAR(500) NOT NULL DEFAULT '/ilphotox-shop-logo.png',
ADD COLUMN "emailLogoUrl" VARCHAR(500) NOT NULL DEFAULT '/ilphotox-shop-logo.png',
ADD COLUMN "footerText" VARCHAR(300) NOT NULL DEFAULT 'ILPhotoX Shop — Rwanda''s trusted marketplace.';
