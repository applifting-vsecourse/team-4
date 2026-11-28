-- The waitlist order of a term follows when the interest in that term was
-- recorded, not when the registration was received (F10-1). Earlier changes
-- did not keep that moment, so existing terms keep the order they had.
ALTER TABLE "registration_term" ADD COLUMN "queuedAt" TIMESTAMPTZ(3);
UPDATE "registration_term" rt
SET "queuedAt" = r."receivedAt"
FROM "registration" r
WHERE r."id" = rt."registrationId";
ALTER TABLE "registration_term" ALTER COLUMN "queuedAt" SET NOT NULL;

-- The organizer who made a change of a registration (F10-1); null is the
-- participant's own change.
ALTER TABLE "registration_change" ADD COLUMN "authorId" TEXT;
ALTER TABLE "registration_change"
  ADD CONSTRAINT "registration_change_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "user"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
