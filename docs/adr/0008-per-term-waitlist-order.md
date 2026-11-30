# ADR-0008: Order each term's waitlist by when that term was added

- **Status:** Proposed
- **Proposed:** 2026-11-28
- **Deciders:** tech lead (`rmnskb`); PM (`darebakdavca`) for the ordering rule
- **Related:** #14, ADR-0002

## Context

The unconfirmed people of a term are evaluated in one order (spec v4 §1): the
stored manual order of F39-1 where there is one, otherwise by
`registration.receivedAt`, then by registration id. A registration can gain a
term after it was received: the participant adds or moves to one (F35-2c), and
with #14 the organizer can too, including on a registration whose terms were
all cancelled.

Ordering by the registration's receipt lets such a term overtake everyone who
queued for it in between: a registration from 1 June that adds a term on
15 June stands before someone who registered for that term on 10 June. #14
requires the opposite, for the participant's and the organizer's changes
alike: the moment of adding the interest in that term decides. Correcting data
or adding another term must not move the terms already held. Re-adding a
cancelled term must not bring back the old place, including a manual position.

## Decision

We order each term's waitlist by `registration_term.queuedAt`, the moment the
interest in that term was recorded:

- Registering sets it to the registration's `receivedAt` for every submitted
  term, so existing behaviour is unchanged for terms submitted with the form.
- A change that adds, moves to or re-adds a term (from no row or a
  `cancelled` one) sets it to the moment of the change; every other change
  leaves it as it is. This is done in `RegistrationChangesRepository.apply`,
  the single place where participants' and organizers' changes are applied.
- A re-added person is removed from the term's stored manual order
  (`accommodation_term_order`), so the manual order cannot restore the old
  place; they queue again by their new moment.
- `termOrder` and the phase-1 evaluation input read `queuedAt` instead of
  `receivedAt`; ties still break on the registration id. The evaluation views
  show this moment next to each person.
- The migration backfills `queuedAt` from `receivedAt`. Earlier changes did not
  keep the moment of adding, so their terms keep the order they had.
- Stored evaluation runs are immutable evidence: a run made before this change
  keeps `receivedAt` in its snapshot, and the evidence view reads it as the
  order key it was.

Phase 2 (room proposals, confirmed people only) keeps ordering people by
`receivedAt` as its accepted spec says; it does not decide who gets a place.

## Alternatives considered

- **Keep `receivedAt` and let the organizer reorder by hand (F39-1):** every
  added term would need a manual correction, and the participant's own
  additions would still overtake others.
- **Derive the moment from the change history (`registration_change`):** the
  order would depend on parsing stored JSON summaries on every evaluation, and
  terms added before the history existed would have no moment at all.
- **Create a new registration for a re-added term:** contradicts #14, which
  keeps the same registration, its payments and its history.

## Consequences

- One indexed column decides the order; the evaluation, manual moves and the
  evidence all read the same key.
- Terms added before this migration keep their receipt-based place; only new
  additions follow the rule. A historical correction would need a manual
  order move.
- Any new way of adding a term to a registration must go through
  `apply` (or set `queuedAt` the same way), otherwise it jumps the queue again.
- Revisit if the order ever has to depend on more than one moment per term,
  for example a separate priority for returning participants.
