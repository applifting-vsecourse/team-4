-- CreateTable
CREATE TABLE "refund" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "registrationId" UUID NOT NULL,
    "submissionKey" UUID NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "refundedOn" DATE NOT NULL,
    "note" VARCHAR(500),
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_expense" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "paidOn" DATE NOT NULL,
    "note" VARCHAR(500),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "event_expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "refund_submissionKey_key" ON "refund"("submissionKey");

-- CreateIndex
CREATE INDEX "refund_registrationId_idx" ON "refund"("registrationId");

-- CreateIndex
CREATE INDEX "event_expense_eventId_paidOn_idx" ON "event_expense"("eventId", "paidOn");

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_registrationId_organizationId_fkey" FOREIGN KEY ("registrationId", "organizationId") REFERENCES "registration"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_expense" ADD CONSTRAINT "event_expense_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_expense" ADD CONSTRAINT "event_expense_eventId_organizationId_fkey" FOREIGN KEY ("eventId", "organizationId") REFERENCES "event"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_expense" ADD CONSTRAINT "event_expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "refund" ADD CONSTRAINT "refund_amount_chk" CHECK ("amountMinor" > 0);
ALTER TABLE "event_expense" ADD CONSTRAINT "event_expense_amount_chk" CHECK ("amountMinor" > 0);
ALTER TABLE "event_expense" ADD CONSTRAINT "event_expense_name_chk" CHECK (length(btrim("name")) > 0);
