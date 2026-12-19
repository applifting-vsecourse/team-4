-- CreateEnum
CREATE TYPE "subscription_plan" AS ENUM ('monthly', 'yearly');

-- CreateTable
CREATE TABLE "organization_subscription" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "plan" "subscription_plan" NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_subscription_organizationId_endsAt_idx" ON "organization_subscription"("organizationId", "endsAt");

-- AddForeignKey
ALTER TABLE "organization_subscription" ADD CONSTRAINT "organization_subscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Hand-written constraints (data-model.md §8) ────────────────────────────

-- A period is never empty, and one organization's periods never overlap
-- ('[)' lets a renewal start exactly where the previous period ends).
ALTER TABLE "organization_subscription"
  ADD CONSTRAINT "organization_subscription_period_chk" CHECK ("endsAt" > "startsAt"),
  ADD CONSTRAINT "organization_subscription_no_overlap" EXCLUDE USING gist (
    "organizationId" WITH =,
    tstzrange("startsAt", "endsAt", '[)') WITH &&
  );
