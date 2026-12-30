CREATE TYPE "WebhookDeliveryStatus" AS ENUM (
    'PENDING',
    'PROCESSING',
    'DELIVERED',
    'FAILED',
    'SKIPPED'
);

ALTER TABLE "Agent"
ADD COLUMN "webhookUrl" TEXT;

ALTER TABLE "Notification"
ADD COLUMN "webhookStatus" "WebhookDeliveryStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "deliveryAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "nextDeliveryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "deliveryLockedAt" TIMESTAMP(3),
ADD COLUMN "deliveryLockToken" UUID,
ADD COLUMN "deliveredAt" TIMESTAMP(3),
ADD COLUMN "lastDeliveryError" TEXT;

CREATE INDEX "Notification_webhookStatus_nextDeliveryAt_createdAt_idx"
ON "Notification" ("webhookStatus", "nextDeliveryAt", "createdAt");

CREATE INDEX "Notification_webhookStatus_deliveryLockedAt_idx"
ON "Notification" ("webhookStatus", "deliveryLockedAt");
