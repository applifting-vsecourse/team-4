-- A repeated submission of one expense adds nothing. Expenses saved before get a key of their own.
ALTER TABLE "event_expense" ADD COLUMN "submissionKey" UUID;
UPDATE "event_expense" SET "submissionKey" = gen_random_uuid();
ALTER TABLE "event_expense" ALTER COLUMN "submissionKey" SET NOT NULL;

CREATE UNIQUE INDEX "event_expense_eventId_submissionKey_key" ON "event_expense"("eventId", "submissionKey");
