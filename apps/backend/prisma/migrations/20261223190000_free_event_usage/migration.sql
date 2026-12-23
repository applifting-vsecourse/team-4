-- #652, ADR-0016: Free limits. A create request's key makes a retry return the
-- same event; each event created in Free leaves a usage row that outlives it.

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "creationKey" UUID;

-- CreateTable
CREATE TABLE "free_event_usage" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "eventId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "free_event_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "free_event_usage_eventId_key" ON "free_event_usage"("eventId");

-- CreateIndex
CREATE INDEX "free_event_usage_organizationId_idx" ON "free_event_usage"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "event_creationKey_key" ON "event"("creationKey");

-- AddForeignKey
ALTER TABLE "free_event_usage" ADD CONSTRAINT "free_event_usage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "free_event_usage" ADD CONSTRAINT "free_event_usage_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
