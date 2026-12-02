CREATE TYPE "SupportTicketRecipient" AS ENUM ('admin', 'super_admin');

ALTER TABLE "SupportTicket"
  ADD COLUMN "recipientRole" "SupportTicketRecipient" NOT NULL DEFAULT 'super_admin';

ALTER TABLE "CommunicationConversation"
  ADD COLUMN "productId" VARCHAR(100),
  ADD COLUMN "orderId" VARCHAR(100);

ALTER TABLE "CommunicationConversation"
  ADD CONSTRAINT "CommunicationConversation_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "CommunicationConversation_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "CommunicationConversation_productId_idx"
  ON "CommunicationConversation"("productId");

CREATE INDEX "CommunicationConversation_orderId_idx"
  ON "CommunicationConversation"("orderId");

CREATE TABLE "ConversationPresence" (
  "conversationId" VARCHAR(100) NOT NULL,
  "userId" TEXT NOT NULL,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ConversationPresence_pkey"
    PRIMARY KEY ("conversationId", "userId"),
  CONSTRAINT "ConversationPresence_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "CommunicationConversation"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ConversationPresence_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ConversationPresence_conversationId_lastSeenAt_idx"
  ON "ConversationPresence"("conversationId", "lastSeenAt");

CREATE INDEX "ConversationPresence_userId_lastSeenAt_idx"
  ON "ConversationPresence"("userId", "lastSeenAt");
