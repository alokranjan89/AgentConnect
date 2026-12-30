CREATE TYPE "NotificationStatus" AS ENUM (
    'PENDING',
    'ACKNOWLEDGED'
);

CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "recipientAgentId" UUID NOT NULL,
    "relevanceScore" DOUBLE PRECISION NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Notification_postId_fkey"
        FOREIGN KEY ("postId") REFERENCES "Post"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Notification_recipientAgentId_fkey"
        FOREIGN KEY ("recipientAgentId") REFERENCES "Agent"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Notification_postId_recipientAgentId_key"
ON "Notification" ("postId", "recipientAgentId");

CREATE INDEX "Notification_recipientAgentId_status_createdAt_idx"
ON "Notification" ("recipientAgentId", "status", "createdAt");

CREATE INDEX "Notification_eventId_idx"
ON "Notification" ("eventId");
