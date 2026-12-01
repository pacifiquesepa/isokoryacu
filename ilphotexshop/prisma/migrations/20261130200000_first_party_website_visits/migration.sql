CREATE TABLE "WebsiteVisit" (
    "id" VARCHAR(100) NOT NULL,
    "path" VARCHAR(2048) NOT NULL,
    "visitorHash" CHAR(64) NOT NULL,
    "referrerHost" VARCHAR(253),
    "userId" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebsiteVisit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WebsiteVisit_createdAt_idx" ON "WebsiteVisit"("createdAt");
CREATE INDEX "WebsiteVisit_visitorHash_createdAt_idx" ON "WebsiteVisit"("visitorHash", "createdAt");
CREATE INDEX "WebsiteVisit_path_createdAt_idx" ON "WebsiteVisit"("path", "createdAt");
CREATE INDEX "WebsiteVisit_userId_createdAt_idx" ON "WebsiteVisit"("userId", "createdAt");

ALTER TABLE "WebsiteVisit"
    ADD CONSTRAINT "WebsiteVisit_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
