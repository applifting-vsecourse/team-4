-- AlterTable
ALTER TABLE "email_delivery"
  ADD COLUMN "errorCode" VARCHAR(32),
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nextAttemptAt" TIMESTAMPTZ(3),
  ADD COLUMN "leaseExpiresAt" TIMESTAMPTZ(3);

-- Rows already finished keep one attempt, so the history reads the same.
UPDATE "email_delivery" SET "attempts" = 1 WHERE "status" IN ('accepted', 'failed');

-- A message in sending when this runs belongs to a sender of the old code,
-- which never finished or is still finishing. Reconstructable messages get a
-- lease so the new code takes them over once the old senders have stopped; a
-- magic link cannot be rebuilt (its token is only a hash) and ends as failed.
UPDATE "email_delivery"
SET "attempts" = 1, "leaseExpiresAt" = now() + interval '5 minutes'
WHERE "status" = 'sending' AND "type" <> 'participant_magic_link';

UPDATE "email_delivery"
SET "status" = 'failed', "errorCode" = 'abandoned', "attempts" = 1
WHERE "status" = 'sending' AND "type" = 'participant_magic_link';

-- Failed rows written before error codes existed.
UPDATE "email_delivery" SET "errorCode" = 'unknown'
WHERE "status" = 'failed' AND "errorCode" IS NULL;

CREATE INDEX "email_delivery_status_nextAttemptAt_idx" ON "email_delivery"("status", "nextAttemptAt");
CREATE INDEX "email_delivery_registrationId_type_status_idx" ON "email_delivery"("registrationId", "type", "status");

ALTER TABLE "email_delivery"
  ADD CONSTRAINT "email_delivery_attempts_check" CHECK ("attempts" >= 0);
