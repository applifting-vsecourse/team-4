-- Indexes for the foreign keys that queries filter on: the position changes of
-- a term and the result events of a registration.

-- CreateIndex
CREATE INDEX "accommodation_intervention_termId_idx" ON "accommodation_intervention"("termId");

-- CreateIndex
CREATE INDEX "registration_result_event_registrationId_idx" ON "registration_result_event"("registrationId");
