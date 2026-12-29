-- CreateEnum
CREATE TYPE "subscription_purchase_status" AS ENUM ('pending', 'succeeded', 'failed');

-- CreateTable
CREATE TABLE "subscription_purchase" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" TEXT NOT NULL,
    "submissionKey" UUID NOT NULL,
    "plan" "subscription_plan" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "status" "subscription_purchase_status" NOT NULL DEFAULT 'pending',
    "subscriptionId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "subscription_purchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_purchase_submissionKey_key" ON "subscription_purchase"("submissionKey");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_purchase_subscriptionId_key" ON "subscription_purchase"("subscriptionId");

-- CreateIndex
CREATE INDEX "subscription_purchase_organizationId_createdAt_idx" ON "subscription_purchase"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "subscription_purchase" ADD CONSTRAINT "subscription_purchase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_purchase" ADD CONSTRAINT "subscription_purchase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_purchase" ADD CONSTRAINT "subscription_purchase_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "organization_subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Hand-written constraints (data-model.md §8) ────────────────────────────

-- A purchase has a price, a succeeded one exactly its period, and a completed
-- one the moment it was completed.
ALTER TABLE "subscription_purchase"
  ADD CONSTRAINT "subscription_purchase_amount_chk" CHECK ("amountMinor" > 0),
  ADD CONSTRAINT "subscription_purchase_period_chk"
    CHECK (("status" = 'succeeded') = ("subscriptionId" IS NOT NULL)),
  ADD CONSTRAINT "subscription_purchase_completed_chk"
    CHECK (("status" = 'pending') = ("completedAt" IS NULL));
