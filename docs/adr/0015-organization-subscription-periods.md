# ADR-0015: Grant Premium from stored subscription periods of the organization

- **Proposed:** 2026-12-19
- **Deciders:** tech lead
- **Related:** #649, #651, #652, #653, #655, #613

## Context

akc.io gets two plans: Free, and Premium as a monthly (399 Kč) or yearly
(1 599 Kč) subscription of the organization, paid in advance. A valid
subscription covers every event of the organization; there is no plan per
event or per participant. Several stories build on the same state:

- activation and manual renewal (#651), where a renewal of a running
  subscription continues from its end;
- a change of interval that starts when the current period ends (#655);
- Free limits (#652) and locking Premium modules, including background jobs
  (#653).

Each of them must reach the same answer to "may this event use Premium now?".
A price or plan name sent by the client must never grant anything, a failed read
must be neither Free nor Premium, and an expired subscription must fall back to
Free without deleting data.

## Decision

- **Periods, not a flag.** We store each paid period as one
  `organization_subscription` row: organization, `plan` (`monthly`, `yearly`),
  `startsAt` and an exclusive `endsAt`. A renewal or a scheduled change adds a
  row; nothing is overwritten, so the history stays.
- **The database keeps periods valid.** `endsAt > startsAt` (CHECK), and the
  periods of one organization never overlap (exclusion constraint on
  `tstzrange(startsAt, endsAt, '[)')`, as `event_term` does with dates). A
  renewal may start exactly where the previous period ends. A write that breaks
  either rule stores nothing.
- **One evaluation.** `EntitlementsService` (module `plans`) is the only place
  that decides. Premium applies when a period covers the moment of the check,
  `startsAt <= now < endsAt`; otherwise the organization is Free. An event
  follows its organization. Both plans grant the same features
  (`room_proposals`, `transport_lists`, `meal_reports`, `economics`). Prices,
  limits and features live in code (`plans/domain/plan-catalog.ts`), not in the
  table.
- **Owner scope and errors.** Reads are scoped to the organization owner; a
  missing and a foreign organization or event are both 404. A failed read throws
  and is never turned into Free or Premium.
- **Gating.** Premium operations call `EntitlementsService.requireFeature`,
  which answers 403 `premium_required` with the feature. The read endpoints are
  `GET /organizations/:organizationId/plan` and
  `GET /organizations/:organizationId/events/:eventId/plan`; they are available
  in Free.
- **Writes belong to activation.** No API writes periods yet. The activation
  flow (#651) inserts them, in the transaction of its payment operation.

## Alternatives considered

- **Plan columns on `organization`** (plan, valid from, valid until): simpler to
  read, but a renewal overwrites the period, a scheduled change needs a second
  set of columns, and the history is lost.
- **Plan per event:** dropped by the PM; the subscription is the organization's.
- **Checking "now" in SQL (`now()`):** the service passes the moment instead,
  so a check and its tests use one explicit clock and the boundaries can be
  tested.

## Consequences

- #651 and #655 only add rows; the constraint rejects a renewal or change that
  would overlap a period already stored, also under concurrency.
- Expiry needs no job: a period stops covering "now" and the organization reads
  as Free, with all its data kept.
- Each gated request reads one indexed row. If that becomes a cost, the answer
  can be cached per request; the rule stays in the service.
- A refund or a cancellation before the end would need its own decision
  (shorten or void a period); none is planned.
