-- AlterTable
ALTER TABLE "email_delivery"
  ADD COLUMN "errorCode" VARCHAR(32),
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nextAttemptAt" TIMESTAMPTZ(3),
  ADD COLUMN "leaseExpiresAt" TIMESTAMPTZ(3);

-- Rows already finished keep one attempt, so the history reads the same.
UPDATE "email_delivery" SET "attempts" = 1 WHERE "status" IN ('accepted', 'failed');

-- A message stuck in sending before leases existed may have gone out: it is
-- shown as failed instead of being sent again.
UPDATE "email_delivery"
SET "status" = 'failed', "errorCode" = 'abandoned', "attempts" = 1
WHERE "status" = 'sending';

-- Failed rows written before error codes existed.
UPDATE "email_delivery" SET "errorCode" = 'unknown'
WHERE "status" = 'failed' AND "errorCode" IS NULL;

CREATE INDEX "email_delivery_status_nextAttemptAt_idx" ON "email_delivery"("status", "nextAttemptAt");
CREATE INDEX "email_delivery_registrationId_type_status_idx" ON "email_delivery"("registrationId", "type", "status");

ALTER TABLE "email_delivery"
  ADD CONSTRAINT "email_delivery_attempts_check" CHECK ("attempts" >= 0);
