-- A bank movement is credited at most once in the organization (#573), even
-- when the same statement is imported into several of its events.

-- The statement's account identifies a movement together with the bank's id.
-- Movements imported before have none (null): they count as the same movement
-- as any other with their bank id.
ALTER TABLE "bank_transaction" ADD COLUMN     "sourceAccount" VARCHAR(30);

ALTER TABLE "bank_transaction" ADD CONSTRAINT "bank_transaction_source_account_chk"
  CHECK ("sourceAccount" IS NULL OR "sourceAccount" ~ '^([1-9][0-9]{0,5}-)?[1-9][0-9]{1,9}/[0-9]{4}$');

-- DropIndex
DROP INDEX "bank_transaction_eventId_bankTransactionId_key";

-- CreateIndex: the same movement imported again into the event is skipped;
-- the service also skips one stored there before, without an account.
CREATE UNIQUE INDEX "bank_transaction_eventId_sourceAccount_bankTransactionId_key" ON "bank_transaction"("eventId", "sourceAccount", "bankTransactionId");

-- CreateIndex: the copies of a movement in the organization's events.
CREATE INDEX "bank_transaction_organizationId_bankTransactionId_idx" ON "bank_transaction"("organizationId", "bankTransactionId");

-- CreateTable: the one payment crediting a movement in the organization.
CREATE TABLE "bank_movement_credit" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "sourceAccount" VARCHAR(30),
    "bankTransactionId" VARCHAR(40) NOT NULL,
    "paymentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_movement_credit_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bank_movement_credit_source_account_chk"
      CHECK ("sourceAccount" IS NULL OR "sourceAccount" ~ '^([1-9][0-9]{0,5}-)?[1-9][0-9]{1,9}/[0-9]{4}$')
);

-- CreateTable: payments found crediting a movement a second time below.
CREATE TABLE "bank_movement_conflict" (
    "paymentId" UUID NOT NULL,
    "creditPaymentId" UUID NOT NULL,
    "detectedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_movement_conflict_pkey" PRIMARY KEY ("paymentId"),
    CONSTRAINT "bank_movement_conflict_other_chk" CHECK ("paymentId" <> "creditPaymentId")
);

-- CreateIndex
CREATE UNIQUE INDEX "bank_movement_credit_paymentId_key" ON "bank_movement_credit"("paymentId");

-- CreateIndex: backs a movement with a known account; pairing locks the
-- organization and bank id, which also covers a movement without one.
CREATE UNIQUE INDEX "bank_movement_credit_organizationId_bankTransactionId_sourc_key" ON "bank_movement_credit"("organizationId", "bankTransactionId", "sourceAccount");

-- CreateIndex
CREATE INDEX "bank_movement_conflict_creditPaymentId_idx" ON "bank_movement_conflict"("creditPaymentId");

-- AddForeignKey
ALTER TABLE "bank_movement_credit" ADD CONSTRAINT "bank_movement_credit_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_movement_credit" ADD CONSTRAINT "bank_movement_credit_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_movement_conflict" ADD CONSTRAINT "bank_movement_conflict_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_movement_conflict" ADD CONSTRAINT "bank_movement_conflict_creditPaymentId_fkey" FOREIGN KEY ("creditPaymentId") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing credits. Every stored movement has no account yet, so the paired
-- movements of the organization with the same bank id are one movement: its
-- oldest payment becomes the credit. Any other payment of it credited the
-- movement again; it stays untouched and is listed for the operator.
INSERT INTO "bank_movement_credit" ("id", "organizationId", "sourceAccount", "bankTransactionId", "paymentId", "createdAt")
SELECT DISTINCT ON (p."organizationId", t."bankTransactionId")
       gen_random_uuid(), p."organizationId", NULL, t."bankTransactionId", p."id", p."createdAt"
FROM "payment" p
JOIN "bank_transaction" t ON t."id" = p."bankTransactionId"
ORDER BY p."organizationId", t."bankTransactionId", p."createdAt", p."id";

INSERT INTO "bank_movement_conflict" ("paymentId", "creditPaymentId")
SELECT p."id", c."paymentId"
FROM "payment" p
JOIN "bank_transaction" t ON t."id" = p."bankTransactionId"
JOIN "bank_movement_credit" c
  ON c."organizationId" = p."organizationId"
 AND c."bankTransactionId" = t."bankTransactionId"
WHERE p."id" <> c."paymentId";

DO $$
DECLARE
  conflicts integer;
BEGIN
  SELECT count(*) INTO conflicts FROM "bank_movement_conflict";
  IF conflicts > 0 THEN
    RAISE NOTICE '% payment(s) credit a bank movement already credited by another payment; see table bank_movement_conflict.', conflicts;
  END IF;
END $$;
