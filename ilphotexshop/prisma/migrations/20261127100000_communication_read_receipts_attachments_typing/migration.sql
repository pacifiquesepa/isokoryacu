ALTER TABLE "CommunicationMessage"
  ADD COLUMN "attachmentData" BYTEA,
  ADD COLUMN "attachmentName" VARCHAR(255),
  ADD COLUMN "attachmentType" VARCHAR(100),
  ADD COLUMN "readAt" TIMESTAMP(3);

CREATE INDEX "CommunicationMessage_conversationId_readAt_idx"
  ON "CommunicationMessage"("conversationId", "readAt");

CREATE TABLE "ConversationTyping" (
  "conversationId" VARCHAR(100) NOT NULL,
  "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ConversationTyping_pkey" PRIMARY KEY ("conversationId", "userId"),
  CONSTRAINT "ConversationTyping_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "CommunicationConversation"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ConversationTyping_expiresAt_idx"
  ON "ConversationTyping"("expiresAt");
