# ADR-0016: Enforce the Free limits in the transaction of the write

- **Proposed:** 2026-12-23
- **Deciders:** tech lead
- **Related:** #652, #649, #651, #653, #655, ADR-0015

## Context

Free allows an organization 3 events over its whole life and each event 25
distinct people with a confirmed term (#652). Premium has neither limit
(ADR-0015). The limits must hold:

- for every path that creates an event or confirms someone: one decision, the
  bulk "Potvrdit všechny vhodné" and direct API requests;
- under concurrency: two creates must not both take the last event, and two
  confirmations in different terms of one event must not both take the last
  place;
- over time: deleting an event does not give its place back, the count never
  expires, and an event created with Premium never counts later;
- for retries: a repeated create must not create or count a second event.

Event creation had no idempotency key. A confirmation locked only its own term
(data-model.md §3.6), which does not serialize confirmations across terms.

## Decision

- **One check, inside the write.** `FreeLimitsService` (module `plans`) reads
  the plan and the count in the transaction of the write it guards, so the
  plan, the count and the write are one consistent step. A refusal is 403
  `free_event_limit` or `free_participant_limit` with `limit`, `used`,
  `allowed` (and `adding`); nothing is written.
- **Events: a usage ledger.** Each event created in Free leaves one
  `free_event_usage` row (organization, event, time). The row outlives its
  event (`eventId` is set null on delete) and is never removed, so the count is
  lifelong. An event created with Premium leaves no row.
- **Events: one create at a time per organization.** A create locks the
  organization row (`FOR NO KEY UPDATE`), then counts, creates the event and
  writes its row.
- **Events: idempotent create.** The request carries a `submissionKey`, stored
  as the unique `event.creationKey`. The same key returns the event it created;
  a key used in another organization is 409 `submission_key_reused`.
- **People: counted, not stored.** The count is the distinct registrations
  with at least one confirmed term in the event, read when confirming. A
  person already confirmed in another term adds nothing. A cancellation frees
  the place at once; nothing to keep in sync.
- **People: one confirmation at a time per event.** A confirmation takes
  `pg_advisory_xact_lock(hashtext('free_participants'), hashtext(eventId))`
  after its registration locks and before its term lock. Only confirmations
  take it, always in that place, so it adds no new lock cycle (§3.6). A bulk
  confirmation over the limit confirms nobody, as for capacity.
- **Nothing is taken away.** When Premium ends, events and confirmed people
  stay, even above the limits; only new creates and confirmations are refused.
  Changes that lower the confirmed people are never refused by the limit.
- **Usage is readable.** `GET …/plan` returns `usage` (events counted and, for
  an event, its confirmed people) in both plans.

## Alternatives considered

- **Counting events from the `event` table:** a deleted event would give its
  place back, and events created with Premium would count after it ends.
- **A counter column on `organization` and `event`:** has to be kept in sync
  with every confirmation, cancellation and change, and still needs a lock.
- **Locking the `event` row for confirmations:** room writes take it
  `FOR SHARE` before the terms, and a confirmation would take it after the
  registrations; a lock of its own avoids reasoning about that order.
- **`SERIALIZABLE` transactions:** rejected for the same reasons as in §3.6.

## Consequences

- Confirmations in one event wait for each other for the few milliseconds of
  the write, in Premium too, so the check needs no special path.
- Events that existed before #652 are not in the ledger and do not count.
- A new path that confirms someone must call `lockConfirmations` and
  `confirmationRefusal`; a new path that creates an event must go through
  `beforeEventCreation`. Today `TermDecisionRepository` and
  `EventsRepository.create` are the only ones.
- #655 (transitions between plans) changes no stored usage; it only changes
  which plan the check reads.
