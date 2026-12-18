-- Boarding of the shared transport (S6-02): one row per traveller marked as
-- boarded on one journey (term, direction and its date). Unmarking deletes it.

-- CreateEnum
CREATE TYPE "transport_direction" AS ENUM ('there', 'back');

-- CreateTable
CREATE TABLE "transport_boarding" (
    "registrationId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "direction" "transport_direction" NOT NULL,
    "tripDate" DATE NOT NULL,
    "boardedById" TEXT NOT NULL,
    "boardedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_boarding_pkey" PRIMARY KEY ("registrationId","termId","direction","tripDate")
);

-- CreateIndex
CREATE INDEX "transport_boarding_eventId_idx" ON "transport_boarding"("eventId");

-- CreateIndex
CREATE INDEX "transport_boarding_termId_idx" ON "transport_boarding"("termId");

-- CreateIndex
CREATE INDEX "transport_boarding_boardedById_idx" ON "transport_boarding"("boardedById");

-- AddForeignKey
ALTER TABLE "transport_boarding" ADD CONSTRAINT "transport_boarding_registrationId_eventId_fkey" FOREIGN KEY ("registrationId", "eventId") REFERENCES "registration"("id", "eventId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_boarding" ADD CONSTRAINT "transport_boarding_termId_eventId_fkey" FOREIGN KEY ("termId", "eventId") REFERENCES "event_term"("id", "eventId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_boarding" ADD CONSTRAINT "transport_boarding_boardedById_fkey" FOREIGN KEY ("boardedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
