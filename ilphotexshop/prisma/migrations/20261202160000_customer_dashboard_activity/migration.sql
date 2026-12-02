ALTER TABLE "ProductEngagementEvent"
  ADD COLUMN "userId" TEXT;

ALTER TABLE "ProductEngagementEvent"
  ADD CONSTRAINT "ProductEngagementEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "ProductEngagementEvent_userId_eventType_createdAt_idx"
  ON "ProductEngagementEvent"("userId", "eventType", "createdAt");
