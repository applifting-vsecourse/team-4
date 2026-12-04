# ADR-0010: Credit a bank movement at most once in the organization

- **Status:** Proposed
- **Proposed:** 2026-12-04
- **Deciders:** tech lead (`rmnskb`)
- **Related:** #573, #533

## Context

An organization's events share its bank account, so the organizer imports the
same monthly statement into each event (F23). Each event stores its own copy of
every movement, unique by `(eventId, bankTransactionId)`, and pairing (F24)
credits a copy with a payment, unique per copy. Nothing stopped two events from
crediting their copies of one movement, so one transfer could pay twice.

The bank's id alone does not identify a movement: two accounts, or two
organizations, may reuse an id, and a match by id must neither merge their
payments nor reveal another organization's data. The statement names its
account on the line above the movements (`Výpis č. 3/2027 z účtu
"2001234567/2010"`), but the parser ignored it, so no stored movement has an
account. Some of them may already be credited twice.

## Decision

- **Identity.** A movement is the statement's account (`prefix-number/bank`
  without leading zeros) plus the bank's id, within one organization. The
  parser reads the account; a statement without one is refused with 400
  `statement_format`. Each event keeps its own copy (`bank_transaction`, unique
  by `eventId`, `sourceAccount` and `bankTransactionId`).
- **One credit.** `bank_movement_credit` holds the one payment crediting a
  movement, unique by organization, bank id and account. Pairing, by variable
  symbol or by hand, takes `pg_advisory_xact_lock` on the organization and the
  bank id, checks the movement's credits and creates the payment with its
  credit in the same transaction. A movement credited elsewhere is refused
  with 409 `transaction_already_paired`, left out of the event's queue and of
  pairing by variable symbol, and counted as `creditedElsewhere` in the import
  result.
- **Movements stored without an account** (`sourceAccount = null`) count as
  the same movement as any other with their bank id in the organization. The
  advisory lock covers them, because the unique index treats nulls as
  distinct. At worst an unrelated movement with the same id is refused and the
  organizer records the payment by hand; it never merges payments.
- **Existing double credits.** The migration makes each movement's oldest
  payment its credit and lists every other payment of it in
  `bank_movement_conflict`. It changes and deletes no payment; the operator
  decides what to do with them.

The rules are in `docs/architecture/data-model.md` (BankTransaction,
BankMovementCredit, BankMovementConflict) and in
`apps/backend/src/modules/payments`.

## Alternatives considered

- **One row per movement in the organization:** the second event's import
  would skip the movement, so payments for that event would stay in the first
  event's queue, where no registration matches them.
- **Unique by organization and bank id:** relies on a global uniqueness of the
  bank's id that is not verified, and merges movements of different accounts.
- **A unique index only, without the lock:** cannot cover movements stored
  without an account, whose null never conflicts.
- **Abort the migration on a double credit:** safest for the books, but it
  would block the automatic deployment of `main` until someone repairs data by
  hand.
- **Leave movements without an account apart from new ones:** never blocks a
  legitimate payment, but a statement imported into one event before the
  change and into another after it could still be credited twice.

## Consequences

- One transfer pays one registration in the organization, also under
  concurrent imports and pairings.
- The import result says how many movements another event credits, so the
  organizer knows why they are not in the queue.
- Statements must be the full export with the account line.
- Movements stored before the change are matched by bank id alone; if two
  accounts of one organization reuse an id among them, the second is refused
  and has to be recorded by hand.
- Revisit when a second bank format arrives (its account line and id rules),
  or when moving a payment between events becomes a feature.
