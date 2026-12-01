ALTER TABLE "Coupon"
  ADD COLUMN "merchantId" TEXT;

ALTER TABLE "MarketingCampaign"
  ADD COLUMN "merchantId" TEXT;

ALTER TABLE "HomepageBanner"
  ADD COLUMN "merchantId" TEXT;

CREATE INDEX "Coupon_merchantId_status_createdAt_idx"
  ON "Coupon"("merchantId", "status", "createdAt");

CREATE INDEX "MarketingCampaign_merchantId_status_createdAt_idx"
  ON "MarketingCampaign"("merchantId", "status", "createdAt");

CREATE INDEX "HomepageBanner_merchantId_status_createdAt_idx"
  ON "HomepageBanner"("merchantId", "status", "createdAt");

ALTER TABLE "Coupon"
  ADD CONSTRAINT "Coupon_merchantId_fkey"
  FOREIGN KEY ("merchantId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MarketingCampaign"
  ADD CONSTRAINT "MarketingCampaign_merchantId_fkey"
  FOREIGN KEY ("merchantId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HomepageBanner"
  ADD CONSTRAINT "HomepageBanner_merchantId_fkey"
  FOREIGN KEY ("merchantId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
