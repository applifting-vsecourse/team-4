# akc.io — data model

Design for **S2-T1 ([#74](https://github.com/applifting-vsecourse/team-4/issues/74))**:
entities, relations, constraints and sources of truth for Sprint 2, plus how the model
grows into the full MVP backlog. Status: **implemented, in review**. The schema lives in
`apps/backend/prisma/schema.prisma`, the migration in
`apps/backend/prisma/migrations/20261017090959_domain_model/`. It was applied to an
empty Postgres 17 database, seeded twice (idempotent) and checked by the DB test suite
in §9. `prisma migrate diff` against the migrated database reports no drift.

**Schema ownership.** The schema has one owner during parallel work: the T1 owner
(JakubHerr). Story branches that need a schema change add a **new** migration in their
own PR and request the T1 owner's review. Applied migrations are never edited.

Context: [T1 issue #74](https://github.com/applifting-vsecourse/team-4/issues/74) ·
[T1 delivery notes](../sprints/sprint-2/delivery.md#t1--společný-datový-model-a-migrace).

## 1. Requirements the model must satisfy

| #   | Requirement                                                                                                                                                                                                          | Source            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| R1  | An organizer owns several organizations. All data belongs to exactly one organization, and foreign data is unreachable for reads and writes.                                                                         | S2-02, S2-03, F41 |
| R2  | An event has terms with calendar dates (both ends inclusive), a price in CZK (≥ 0) and **no overlap** within the event.                                                                                              | S2-04             |
| R3  | Event name, location, terms and prices are locked from the first opening onward. The public description remains editable through the public-presentation endpoint; public contact fields are optional independently. | S2-04, S2-06, F55 |
| R4  | Rooms belong to one event and have a unique label. Availability, base beds and extra beds are set per room and term. Capacity of a term = Σ (base beds + extra beds) of rooms available in it.                       | S2-05             |
| R5  | Room edits must not drop any term's capacity below its confirmed count.                                                                                                                                              | S2-05             |
| R6  | A registration is always saved. Each term starts _pending_ (S3-01), then is independently _confirmed_ (a bed) or _waitlisted_ (none). There is **no aggregate status that hides a mixed result**.                    | S2-08, T1         |
| R7  | Concurrent decisions never confirm more people than the capacity.                                                                                                                                                    | S2-08, F53        |
| R8  | One registration per e-mail per event. Retrying a lost request creates no duplicate.                                                                                                                                 | S2-08             |
| R9  | Each registration has a unique VS, one amount due (Σ confirmed term prices) and one reminder date (confirmation + N days). It keeps the bank account and reminder-day settings in force when it was received.        | S2-09             |
| R10 | Payments: positive CZK amount with ≤ 2 decimals, received date, no duplicates on double submit, immutable. Balance can be debt, settled or overpaid.                                                                 | S2-12             |
| R11 | Participant accounts are separate from the personal data on each registration. One account per e-mail, created only once a registration exists.                                                                      | S2-13, T1         |
| R12 | Magic links last 15 min and are single use. Participant sessions last 7 days and can be revoked. They never grant organizer access. Tokens are never exposed.                                                        | S2-13             |
| R13 | Confirmation e-mail failures are recorded and traceable. Provider acceptance is not reported as delivery.                                                                                                            | S2-15, T3         |
| R14 | Do not break the existing BetterAuth model.                                                                                                                                                                          | T1                |

## 2. Entity overview

```mermaid
erDiagram
    User ||--o{ OrganizationMember : "is member"
    Organization ||--o{ OrganizationMember : has
    Organization ||--o{ Event : owns
    Organization ||--o{ OrganizationSubscription : "pays for"
    Organization ||--o{ SubscriptionPurchase : "buys"
    SubscriptionPurchase |o--o| OrganizationSubscription : "adds"
    Organization ||--o{ FreeEventUsage : "has used in Free"
    Event ||--o{ EventTerm : has
    Event ||--o{ Room : has
    Room ||--o{ RoomTermAvailability : "available in"
    EventTerm ||--o{ RoomTermAvailability : "offers"
    Event ||--o{ Registration : receives
    ParticipantAccount ||--o{ Registration : "owns (by e-mail)"
    Registration ||--|{ RegistrationTerm : "selects 1..n"
    EventTerm ||--o{ RegistrationTerm : "selected in"
    Registration ||--o{ Payment : "paid by"
    Event ||--o{ RegistrationQuestion : asks
    RegistrationQuestion ||--|{ RegistrationQuestionOption : "offers 2..10"
    Registration ||--o{ RegistrationAnswer : answers
    RegistrationQuestionOption ||--o{ RegistrationAnswer : "chosen in"
    User ||--o{ Payment : "recorded"
    ParticipantAccount ||--o{ ParticipantMagicLink : ""
    ParticipantAccount ||--o{ ParticipantSession : ""
    Registration ||--o{ EmailDelivery : ""
    ParticipantAccount ||--o{ EmailDelivery : ""
```

| Entity                                          | Table                                            | Purpose                                                                                           |
| ----------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `User` (+ `Session`, `Account`, `Verification`) | existing                                         | BetterAuth organizer identity. Unchanged apart from back-relations.                               |
| `Organization`                                  | `organization`                                   | Tenant.                                                                                           |
| `OrganizationMember`                            | `organization_member`                            | User ↔ organization with a role. Sprint 2 has only `owner`.                                       |
| `OrganizationSubscription`                      | `organization_subscription`                      | One paid Premium period of the organization; none covering now is Free (#649, ADR-0015).          |
| `SubscriptionPurchase`                          | `subscription_purchase`                          | One confirmed activation or renewal with its simulated payment; adds at most one period (#651).   |
| `FreeEventUsage`                                | `free_event_usage`                               | One event created in Free; outlives the event and counts toward the Free limit (#652, ADR-0016).  |
| `Event`                                         | `event`                                          | Event, lifecycle state, payment configuration for **new** registrations.                          |
| `EventTerm`                                     | `event_term`                                     | Dated run with price. Named _EventTerm_ so it does not collide with "terms and conditions" (F07). |
| `Room`                                          | `room`                                           | Accommodation unit; its beds and availability are per term.                                       |
| `RoomTermAvailability`                          | `room_term_availability`                         | Which rooms count towards which term's capacity.                                                  |
| `ParticipantAccount`                            | `participant_account`                            | Participant identity = normalized e-mail.                                                         |
| `ParticipantMagicLink` / `ParticipantSession`   | `participant_magic_link` / `participant_session` | Passwordless participant access, separate from BetterAuth.                                        |
| `Registration`                                  | `registration`                                   | Submission: personal data snapshot, VS, payment snapshot, reminder date.                          |
| `RegistrationTerm`                              | `registration_term`                              | Selected term + participation outcome + price snapshot.                                           |
| `RegistrationChange`                            | `registration_change`                            | A participant's change of an own registration, executed or awaiting approval (§3.13).             |
| `TransportBoarding`                             | `transport_boarding`                             | A traveller marked as boarded on one journey of the shared transport (S6-02).                     |
| `RegistrationQuestion` (+ `…Option`)            | `registration_question` (+ `_option`)            | The organizer's own categorical questions of the form and their options (#485, §3.14).            |
| `RegistrationAnswer`                            | `registration_answer`                            | A participant's chosen option of one question; no row is no answer (#485).                        |
| `AccommodationRules`                            | `accommodation_rules`                            | Hard attribute, its non-determining answers and ranked soft attributes of an event (§3.14).       |
| `AccommodationManualValue`                      | `accommodation_manual_value`                     | The organizer's determination of a participant's effective value (§3.14).                         |
| `AccommodationTermOrder`                        | `accommodation_term_order`                       | A manually changed order of a term's unconfirmed participants (§3.14).                            |
| `AccommodationIntervention`                     | `accommodation_intervention`                     | Immutable record of a manual position change or determination, with its reason (§3.14).           |
| `AccommodationRun`                              | `accommodation_run`                              | Immutable evaluation of one term: input snapshot, order used and proposal (§3.14).                |
| `AccommodationTermState`                        | `accommodation_term_state`                       | Input and layout versions, scheduled and running evaluation and room proposal of a term (§3.14).  |
| `AccommodationRoomProposal`                     | `accommodation_room_proposal`                    | Immutable room proposal of one term: input snapshot, layout and scores (§3.14).                   |
| `RoomProposalApplication`                       | `accommodation_proposal_application`             | Immutable record of one "Použít návrh" of a term's proposal, keyed per attempt (§3.14).           |
| `Payment`                                       | `payment`                                        | Received payment recorded by an organizer.                                                        |
| `BankTransaction`                               | `bank_transaction`                               | Incoming movement of an imported bank statement, not yet paired with a registration (F23).        |
| `BankMovementCredit`                            | `bank_movement_credit`                           | The one payment crediting a bank movement in the organization (#573).                             |
| `BankMovementConflict`                          | `bank_movement_conflict`                         | A payment found crediting a movement a second time when the credits were first recorded (#573).   |
| `EmailDelivery`                                 | `email_delivery`                                 | Outbound e-mail log and queue (status, attempts, lease, provider id, safe error code).            |
| `RateLimitHit`                                  | `rate_limit_hit`                                 | One accepted public request while it counts towards a rate limit (#559, ADR-0011).                |

## 3. Design decisions

### 3.1 Identity: organizers vs participants

- **Organizers** are BetterAuth `User`s (e-mail + password). BetterAuth stays a black
  box. We only add relations that point _to_ `user`.
- **Participants get their own identity tables** instead of a BetterAuth magic-link
  plugin. BetterAuth keeps one `user` per e-mail, so a participant magic-link session
  would be a session of the same `user` that may also be an organizer. That violates
  R12 ("participant magic link gives only participant access"). Separate tables make
  the two sessions impossible to confuse. A participant guard never reads BetterAuth
  cookies, and organizer guards never accept participant tokens.
- `ParticipantAccount.email` stores the **normalized** form (trimmed, lower-cased)
  and is unique. It is upserted inside the registration transaction, so an account
  exists only once there is a registration (R11, S2-13: "no account for e-mails
  without registrations").
- `Registration` keeps its **own copy** of first/last name, e-mail as typed and phone.
  The account is the login key, while the registration holds the personal data of that
  submission (R11).
- `ParticipantAccount` also holds an optional **profile** (S4-08): `firstName`,
  `lastName` and `phone` (E.164), each `NULL` when not filled in. CHECK constraints
  refuse a blank name and a phone outside E.164. The profile only prefills a new
  registration form; saving a registration never writes it, and editing the
  profile never changes existing registrations or the account e-mail.
- **Tokens are stored only as SHA-256 hashes** (`tokenHash`). The raw token exists
  only in the e-mail link or the cookie.
  - Magic link: `expiresAt = createdAt + 15 min`. It is consumed with
    `UPDATE … SET consumedAt = now() WHERE tokenHash = $1 AND consumedAt IS NULL AND expiresAt > now()`.
    Affected rows = 1 means success, which makes it single use under races too.
  - Session: `expiresAt = createdAt + 7 days`. Logout sets `revokedAt`.
  - Rate limiting of magic-link requests can count recent rows in
    `participant_magic_link (participantAccountId, createdAt)`. An e-mail without an
    account returns the same response and creates nothing.

### 3.2 Tenancy and isolation

- `organizationId` is stored on the rows that are **addressed directly** by API
  routes and filtered across an organization: `Event`, `Registration`, `Payment`.
  Rooms and terms are always reached through their event.
- **Composite foreign keys make cross-tenant links impossible in the database:**
  `registration (eventId, organizationId) → event (id, organizationId)` and
  `payment (registrationId, organizationId) → registration (id, organizationId)`.
  Event-local children use the same pattern with `eventId`. For example,
  `registration_term (termId, eventId) → event_term (id, eventId)` guarantees a
  registration can only select terms of its own event, and `room_term_availability`
  can only link a room and a term of the same event.
- Application rule: **every repository method on tenant data takes `organizationId`**
  from the authorized context (membership verified for the URL's organization) and puts
  it in the `WHERE`. Lookups by id alone are not allowed. A missing row and a foreign row
  are therefore indistinguishable and both become `404` "Záznam není dostupný"
  ("Record not available") (S2-03).
- Who may manage an organization is defined once, in
  `apps/backend/src/shared/auth/organizer-scope.ts`: the Prisma predicates for the
  organization, event and registration, and the same event check for raw SQL. Today it
  is the organization's owner; a change of the rule is made there, not per query.
- The **active organization** is part of the URL (`/organizations/:organizationId/…`),
  not server state. Switching organizations is navigation, so two tabs cannot leak into
  each other. The frontend may remember the last one in `localStorage`.
- Postgres row-level security is a possible later hardening step (F41: "isolation
  checked in the database"). The composite keys above already make the stored data
  consistent, and T4 tests the API layer.

### 3.3 Event lifecycle and locking

- `status`: `draft → open ⇄ closed`. `firstOpenedAt` is set on the first `draft → open`
  transition and never cleared.
- **Lock rule (R3):** when `firstOpenedAt IS NOT NULL`, the service rejects changes to
  `name/description/location` and any insert/update/delete on `event_term`. Rooms and
  payment settings stay editable (S2-05, S2-09).
- **Open preconditions** (S2-06), checked in the same transaction as the status change:
  non-empty name/description/location, ≥ 1 term, `bankAccountNumber` + `bankCode` set,
  `paymentReminderDays > 0`. Rooms are not required.
- A DB `CHECK (status = 'draft' OR "firstOpenedAt" IS NOT NULL)` keeps the two fields
  consistent.
- Because terms are frozen before any registration can exist (drafts accept none),
  `registration_term → event_term` can safely be `ON DELETE RESTRICT`.
- `publicId` is a short random URL-safe id (e.g. nanoid, 12 chars) for the public link
  `/e/:publicId`. It keeps internal UUIDs out of shared links and survives renames
  (F56). The public endpoint returns nothing for drafts.

### 3.4 Terms and dates

- `startDate` / `endDate` are `DATE` columns. Both days are part of the term.
  Constraints:
  - `CHECK ("endDate" >= "startDate")`
  - **No overlap**, enforced by the database with an exclusion constraint:
    `EXCLUDE USING gist ("eventId" WITH =, daterange("startDate", "endDate", '[]') WITH &&)`
    (needs `btree_gist`). With an inclusive `[]` range, 1.–7. and 7.–10. overlap, and
    8.–10. is fine, exactly as S2-04 requires.
- Prisma cannot express exclusion or check constraints, so they go into the migration
  SQL by hand (§8). Services still validate first so users get field-level errors. The
  constraint is the safety net.

### 3.5 Money

- All amounts are **integers in minor units (haléře)**: `priceMinor`, `amountMinor`.
  This is exact, needs no Decimal library, and maps 1:1 to "≤ 2 decimals" (S2-12).
  `Int` covers up to ~21 million CZK per value. DTOs validate a sane upper bound.
- Currency is **CZK by contract** in Sprint 2 (no column). If multi-currency comes,
  add `currency CHAR(3)` to `Event` and snapshot it onto `Registration`.
- `CHECK ("priceMinor" >= 0)` on terms and `CHECK ("amountMinor" > 0)` on payments.

### 3.6 Capacity and concurrency (R5, R7)

Capacity is **derived**, never stored:

```sql
capacity(term)  = Σ (baseBeds + extraBeds)  for rows in room_term_availability(term) with isAvailable
confirmed(term) = count(registration_term WHERE termId = term AND status = 'confirmed')
free(term)      = capacity − confirmed
pending(term)   = count(registration_term WHERE termId = term AND status = 'pending')
waitlisted(term)= count(registration_term WHERE termId = term AND status = 'waitlisted')
```

**Serialization point: the `event_term` row lock.** Every operation that can change
`capacity` or `confirmed` for a term runs in one transaction that first locks the
affected term rows:

```sql
SELECT id FROM event_term WHERE id = ANY($termIds) ORDER BY id FOR UPDATE;
```

- **Registration submit (S2-08, S3-01):** lock the selected terms (sorted by id,
  which prevents deadlocks) and insert each `registration_term` as `pending`. The
  capacity decides nothing on submit: the organizer confirms or waitlists from the
  term evaluation (spec v4 §3), so a full or bed-less term is saved the same way. A
  participant's move (§3.13) also lands in `pending`.
- **Confirmation of a participant (S3-02):** check, then write. The check (below) reads
  the term at its `accommodation_term_state.inputVersion` without a lock. The write locks
  **only its own term row**, then that term's state row (`FOR UPDATE`), and saves only if
  the version is still the one checked; otherwise it checks again, at most three times,
  and then refuses with 409 `term_changed`. A proposal confirmed as a whole (Potvrdit
  všechny vhodné) compares the version of its run the same way.
- **The Free limit of confirmed people (#652, ADR-0016):** a confirmation takes an
  advisory lock of its event (`'free_participants'`, `eventId`) **after the registration
  locks and before the term lock**. Under it, in Free, it counts the distinct people with
  a confirmed term in the event and refuses with 403 `free_participant_limit` when the
  people it adds would exceed the limit; a proposal confirmed as a whole is refused as a
  whole. The lock serializes confirmations across the terms of one event, which the term
  lock alone does not.
- **Room edit/delete/availability change (S2-05, #560):** check, then write. The check
  covers every term in which the room loses beds or availability (`shrunkTerms`); adding
  a room, adding beds or renaming checks nothing. The write locks the event row
  (`FOR SHARE`) and **all terms of the event** (sorted by id), compares the `inputVersion`
  of the checked terms (retrying like a confirmation), applies the change, bumps the
  `inputVersion` and layout version of every term, and still refuses any
  `capacity_after < confirmed` that the change lowered. Every refusal rolls the whole
  change back.
- **The check** is `TermFeasibility` (accommodation module), the one rule for "do the
  confirmed participants still fit": the phase-1 solve of the confirmed set (with the
  person being confirmed), rooms split by the hard attribute. More people than beds is
  `no_capacity` and a term without a hard attribute fits by the count, without solving.
  A refusal is 409 `no_capacity` / `incompatible_rooms` for a confirmation and
  `capacity_below_confirmed` / `incompatible_rooms` for a room change, which lists each
  term with its `reason`. A check that does not finish (solver timeout) is 503
  `check_unavailable` and saves nothing. The solver never runs under a lock.
- **A term that did not fit already** (data from before #560) is not blamed on a room
  change: the change is allowed unless it lowers that term's beds below the confirmed
  participants, so corrections can be made one room at a time.
- **Future** cancel, promotion and offers (F14, F16) use the term row lock too.

**Lock scope rule.** A new submission locks only its own terms: it never frees a bed, so
it cannot affect other terms. A confirmation locks only its own term: it takes a bed in
that term alone, and the term row lock serializes it with room writes, which lock every
term of the event; the `inputVersion` catches what changed between its check and its
write. Room writes lock all terms of the event up front, in id order. A partial lock that
later grows into a full one can deadlock against another writer, so never lock "what I
need so far" and extend it later.

**Who holds a bed.** Today only `confirmed` does. Later states (`offered`, F16) hold a
bed too, so write the capacity query as "holders of a bed" in one place instead of
repeating `status = 'confirmed'`. Staff reservations and accessible rooms (F11, F12)
turn "free = capacity − confirmed" into a feasibility check, so keep the capacity logic
in one domain function that every write goes through: `TermFeasibility` (#560). Bed
totals are summed by one function, `bedTotals`, for the rooms overview, the checks and the
term evaluation alike.

Why this design: it is correct under the default `READ COMMITTED` isolation, easy to
reason about and test (T4 fires real concurrent requests at the last bed), and keeps a
single source of truth (no counters to drift). Expected contention is tiny: one lock per
term, held for milliseconds. Alternatives considered:

- **Denormalized `capacity`/`confirmedCount` columns + `CHECK (confirmedCount <= capacity)`
  - conditional `UPDATE … WHERE confirmedCount < capacity`.** The database itself then
    enforces the invariant. The cost is that counters must be maintained on every
    room/registration change. This is a good hardening step if load tests (F51) show lock
    contention, and can be added later.
- **`SERIALIZABLE` transactions.** These need retry loops around every write and give
  less predictable behaviour in Prisma. Rejected.

Prisma: use an interactive `prisma.$transaction(async (tx) => …)` with
`tx.$queryRaw` for the `FOR UPDATE` step. This logic lives in a repository method such as
`RegistrationRepository.createWithAllocation()`, not in controllers.

### 3.7 Registration uniqueness and idempotency (R8)

- `UNIQUE (eventId, participantAccountId)`: one registration per e-mail per event,
  enforced even under concurrency. A second submit with the same e-mail, from any
  browser, hits the constraint. The API answers with "already registered, request a
  magic link" and **does not reveal** the existing data (S2-08).
- `submissionKey UUID UNIQUE`: generated by the form when it is opened and sent with
  the submit. A retry after a lost response with the **same key** returns the
  original result (the same browser legitimately sees its own outcome, S2-14). A
  different key with the same e-mail gets the "already registered" response.
  - `payloadHash` stores a SHA-256 of the normalized submission (trimmed names,
    normalized e-mail, E.164 phone, sorted term ids). A reused key with a different
    payload gets `409 submission_key_reused` and changes nothing.
- The submit also queues the confirmation e-mail as a `pending` `email_delivery` row in
  the same transaction (S2-15 sends it), so a saved registration always has exactly
  one, a failed send never undoes the registration, and a retry adds none.
- Contact details (`firstName`, `lastName`, `email`, `phone`) are not validated by the
  database beyond their lengths; the API trims them and stores the phone in E.164.
- The result page right after submit is served from the POST response held in client
  memory. There is no extra token, and re-access after closing the page goes through
  the magic link (S2-14).

### 3.8 Variable symbol

- Generated by a Postgres sequence `registration_variable_symbol_seq` (start e.g.
  `1000001`) as the column default, stored as `VARCHAR(10)` with
  `CHECK ("variableSymbol" ~ '^[0-9]{1,10}$')` and `UNIQUE`.
- **Globally unique**, not just per organization or account. That is simpler and makes
  future bank-statement matching (F23/F24) unambiguous even if two organizations share
  a bank account.
- Trade-off: sequential symbols reveal roughly how many registrations exist system-wide.
  If that matters, switch to random 10-digit values with retry on unique violation. The
  schema stays the same.

### 3.9 Payment obligation and balance (R9, R10)

The payment reminder contract follows [#138](https://github.com/applifting-vsecourse/team-4/issues/138)
and the PM decision of 21 October 2026. `paymentReminderDays` is a positive whole
number configured by the organizer, not a fixed deadline. #128 calculates
`paymentReminderAt` from participation confirmation, independently of email sending
or delivery. A zero obligation has no reminder date. Passing the reminder date,
non-payment or partial payment never changes participation, occupancy or capacity
and never cancels a registration. Automatic reminder scheduling and sending are
outside Sprint 2; showing a date does not promise an automatic email.

Changes to event settings apply only to new registrations. Existing instruction
snapshots and reminder dates are immutable. The #138 migration renames the old
columns and constraints in place, preserving stored values and null dates without
recalculation. Existing migration files remain historical records.

The table separates the facts that are stored from the values that are derived:

| Value                                             | Stored or derived                                 | Rule                                                                                                                                                                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bank account, reminder days for this registration | **stored snapshot** on `Registration`             | Copied from `Event` at receipt. Later event changes do not touch it (S2-09).                                                                                                                                                                                           |
| Price of each selected term                       | **stored snapshot** `RegistrationTerm.priceMinor` | Copied at receipt. Prices are locked anyway, but the snapshot keeps the record self-contained for future pricing (F08).                                                                                                                                                |
| Price of selection                                | derived                                           | Σ `priceMinor` over all selected terms.                                                                                                                                                                                                                                |
| **Amount due**                                    | derived                                           | Σ `priceMinor` over terms with `status = confirmed`.                                                                                                                                                                                                                   |
| **Reminder date**                                 | **stored** `Registration.paymentReminderAt`       | Set when the amount due first becomes > 0: confirmation moment + `paymentReminderDays` days, computed in Europe/Prague local time, so it lands on the same wall-clock time N days later across DST changes. `NULL` when nothing is due (none confirmed, or only free). |
| Paid                                              | derived                                           | Σ `Payment.amountMinor`.                                                                                                                                                                                                                                               |
| Balance                                           | derived                                           | due − paid.                                                                                                                                                                                                                                                            |
| Payment state (filter)                            | derived                                           | `none`: due = 0 ∧ paid = 0 · `unpaid`: due > 0 ∧ paid = 0 · `partial`: 0 < paid < due · `paid`: paid = due > 0 · `overpaid`: paid > due (includes due = 0 ∧ paid > 0, S2-12).                                                                                          |

The amount due is derived instead of stored because a future promotion or cancellation
(F10, F16) then only changes `registration_term`, and the amount follows automatically.
A stored copy could drift. The reminder date has to be stored because it is a moment in time
that a later recomputation must not move.

Payments are **append-only** (no update or delete in Sprint 2). `submissionKey UUID UNIQUE`
is generated when the payment form opens, so a double click or retry inserts at most one
row (S2-12). `receivedOn` is a `DATE`, validated as "not after today in Europe/Prague" in
the service. A CHECK against the current date would not be immutable. `recordedById`
records which organizer entered the payment, as groundwork for history (F39).

For list filters, calculate due/paid per registration in one aggregate query, or with a
SQL view `registration_balance(registrationId, dueMinor, paidMinor)`. Event sizes, at most
hundreds of registrations, do not justify stored totals.

### 3.10 Participation status filters (S2-11)

- With a term filter: `EXISTS (registration_term WHERE termId = :t AND status = :s)`.
  Term and status are evaluated on **the same** row.
- Without a term filter: `EXISTS (registration_term WHERE status = :s)` matches if
  any term has that status.
- Default sort `receivedAt ASC`, supported by index `(eventId, receivedAt)`.
- The filter offers `pending`, `confirmed` and `waitlisted`; a `cancelled` term is history, not a participation.

### 3.11 E-mail log (R13)

- The `pending` `EmailDelivery` row is created **in** the registration transaction
  (§3.7); the e-mail is rendered and sent only after it commits, and only for a newly
  saved registration (a repeat or duplicate sends nothing). The row becomes `accepted`
  with `providerMessageId` once the provider accepts the message, or `failed` with a
  **sanitized** `errorMessage` and a safe `errorCode`.
- **Retries and restarts.** Confirmations and participant updates are sent from the row, so a
  restart loses nothing: `pending` rows are picked up by a periodic scan (every backend runs it).
  A send is claimed in one statement (`sending`, `attempts + 1`, `leaseExpiresAt`), so two
  backends never send one message at once; a lease that runs out means the sender died and the
  message is taken over. A temporary failure (4xx, network, timeout) returns the row to
  `pending` with a growing `nextAttemptAt`, up to 5 attempts; a 5xx reply or a message that
  cannot be built is `failed` at once. Every transition names its attempt, so a sender that
  lost its lease cannot overwrite the new one. A working attempt renews its lease, a slow preparation is given up after
  2 minutes and can no longer call the mailer, and an update waits for older unfinished updates
  of the registration.
- **Unknown outcome.** `accepted` means the provider took the message, never that it reached a
  mailbox. If the process dies or the connection breaks after the message was handed over, the
  outcome is unknown and the message is sent again after the lease: at-least-once, so it may
  arrive twice, but is never silently lost. A magic-link e-mail is not retried (its token is
  stored only as a hash); one that never settled is marked `failed`/`abandoned`.
- The organizer sees failures in K vyřízení and in the registration's detail (code, never
  content). A failure stays listed: another accepted message may report a different event.
- The confirmation carries its own magic link (R12), issued when it is sent. It is not
  counted by a delivery row of its own and is not subject to the request limit, but it
  is stored like any link and so counts toward the next request's limit window.
- "Accepted" is deliberately not "delivered". A `delivered`/`bounced` state can be
  added later from Resend webhooks (F50).
- The e-mail body is **not stored**, because it contains the magic-link token.
- The registration result never depends on this table (R13, S2-15).
- `email_delivery_target_chk`: a `registration_confirmation` row has a `registrationId`,
  a `participant_magic_link` row has a `participantAccountId`. A confirmation may set
  both, because it carries a magic link.

### 3.12 Conventions

- Table names are `snake_case` via `@@map`. Columns stay camelCase, like the existing
  BetterAuth tables.
- Primary keys: `UUID` v7 (`@default(uuid(7)) @db.Uuid`). They are time-ordered, so
  B-tree indexes stay compact. Ids are not secrets, because isolation relies on §3.2,
  not on guessing.
- Timestamps: `timestamptz(3)`, stored in UTC and displayed in Europe/Prague. Calendar
  dates: `date`.
- Deletes are `RESTRICT` by default. `CASCADE` is used only for pure child rows (room
  availability, participant tokens, room placements). Nothing that touches money or
  registrations cascades: a registration, its participation in a term and its payments
  are never deleted by a cascade.
- **Deleting a room** (§3.6, #560) is refused with 409 when the confirmed participants
  of a term would no longer fit the remaining rooms (`capacity_below_confirmed`,
  `incompatible_rooms`) or a term changed meanwhile (`term_changed`); nothing is
  deleted then. Neither a lock nor a publication refuses it. Once allowed, the room's
  availability and every `room_placement` in it are deleted, locked ones included.
  The registrations, their participation status, their payments and the term's
  `room_publication` stay as they were. The people turn unplaced, a participant of a
  published term sees no room yet, and the term's input and layout versions change, so
  a stored room proposal turns stale. A lock only keeps a placement from manual moves,
  removal and the room proposal; a publication only shows the placements to
  participants.
- **One migration per story.** Each story that needs schema changes adds its own
  migration in its own PR, never one large migration for several stories.
- Enum values are added **one per migration**, and a new value is not used (in a CHECK,
  default or data) in the same migration. Older Postgres versions reject both.
- **Never use a nested Prisma `create` across a composite FK.** Prisma cannot fill the
  second column of the key (`(roomId, eventId)`, `(registrationId, eventId)`) and the
  insert fails. Create the children with `createMany` and the explicit `eventId` or
  `organizationId`. The same applies to factories and the seed.
- A column that later stories need but Sprint 2 rows cannot have (for example a birth
  date) is added as **nullable** and tightened in the story that fills it.
- Text limits: names 100, event name 200, location 300, e-mail 320, phone 16 (E.164,
  normalized with `libphonenumber-js` before storing).

### 3.13 Participant changes and approval (F35-2a)

A participant may change an own registration: first name, last name and phone (the e-mail is
the sign-in identity and never changes), move a term to another term of the same event, and
cancel single terms or the whole registration.

- **Cancelled terms.** `ParticipationStatus` has a third value, `cancelled`. The row is kept
  as history and holds no bed (occupancy counts only `confirmed`), owes nothing
  (`amountDue` sums `confirmed`) and is left out of the selected price. A registration whose
  terms are all `cancelled` is a cancelled registration; it is derived, not stored. A term
  released earlier may be moved back to: the row is reused at the term's current price.
- **Move.** The source row becomes `cancelled`, the target row is created (or reused) as
  `pending`: the organizer decides it like a new registration (S3-01). Moving from a confirmed
  term gives up that place, so it needs the participant's explicit consent (`acceptRelease`,
  else 409 `release_consent_required`). Without it nothing is executed and no request is filed.
- **Approval.** `event.changeApprovalDays` (F35-1a) is the threshold in calendar days before a
  term's start (Europe/Prague). One affected term inside it is enough. Affected terms: all
  active terms for a data change, the old and the new term for a move, the cancelled terms for
  a cancellation. Without the setting every change is executed directly. The threshold is
  evaluated at submit time; the client sends what its review showed (`expectsApproval`) and a
  different result is refused (409 `approval_changed`) for a new confirmation.
- **`registration_change`.** One row per change: `status` is `applied` (executed at once),
  `pending` (waits for the organizer), `approved` or `rejected`. `proposal` holds what was
  asked for, `summary` the original and proposed values, term states, price and balance.
  `summary` is worked out live for a pending request and frozen when it is decided. A partial
  unique index allows one `pending` row per registration, and `decidedAt` is set exactly when
  the status is not `pending`. Rows are never deleted.
- **Health note (#561).** A change never stores the health text: `summary.needs` holds
  transport and diet only, `summary.health` how the note changed (`added`, `changed`,
  `cleared` or null) and `proposal.needs` has no `health`. The note is saved at once, also
  while a request waits and also when the rest of the change needs approval; it is then
  recorded as an `applied` change of its own. Saving it bumps `version` and moves a waiting
  request made on the previous version to the new one (`proposal.baseVersion`), so the request
  stays approvable and, holding no health, cannot write an old note back. A form opened before
  the note changed is refused as stale. A cleared note is gone from the registration and from
  every change.
- **Nothing is reserved or changed while pending.** Data, participation, capacity and balance
  stay as they were until approval; the target term is not held.
- **Version.** `registration.version` is bumped by every executed change. A proposal carries
  the version it was made on; an older one is refused (409 `registration_stale`) and must not
  overwrite the newer data. A request stores the version it was made on
  (`proposal.baseVersion`); approving it after the registration changed is refused the same
  way (409 `registration_stale`, `isStale` on the request) and it can only be rejected.
- **Execution** (direct change and approval) runs in one transaction: lock the registration,
  lock the affected `event_term` rows in id order (the serialization point of §3.6), then
  write. The consent given on submit stays valid on approval, because approving an unchanged
  registration (same `version`) meets the same confirmed places.
- **Idempotent decisions.** Approving an approved (or rejecting a rejected) request returns it
  without doing anything again; the opposite decision is 409 `change_already_decided`.
- **Money.** No cancellation fee or refund is computed. Payments stay as recorded; a lower
  amount due shows as an overpayment (negative balance). A change never confirms a term, so it
  never makes something owed for the first time.

### 3.14 Accommodation evaluation (S3-T3, S3-T4, S3-01)

The rules are the S3-T3 specification v4 on #181. One term is evaluated at a time from its
current data; a run only proposes and never changes a participation, a debt or a room.

- **Rules.** `accommodation_rules` holds at most one hard attribute (the categorical question
  that splits rooms), its non-determining answers and the ranked soft attributes. No row means
  no hard attribute: capacity and order alone decide.
- **Attributes (#485).** A categorical question is gender (built in, `gender` with fixed codes)
  or one of the event's own `registration_question`s, at most 5 with 2–10 options. A question's
  id is its attribute and its option ids are the values, so labels can be renamed without
  touching rules or snapshots. A question or option that is answered, or a question the rules
  use, is never deleted (`registration_answer` FKs are `RESTRICT`; question saves take the
  `accommodation_rules` row lock that rule saves take).
- **Effective value.** A participant's determining answer, or the organizer's determination in
  `accommodation_manual_value`. The determination records the `attribute` it was made for and
  counts only while that is still the hard attribute. The determination stores the answer it was made on
  (`basedOnAnswer`) and applies only while the answer is still the same, so any change of the
  answer cancels it without a trigger. Without an effective value the participant is not
  evaluated (reason R); no value is guessed.
- **Order.** By `registration_term.queuedAt` (the moment the interest in that term was recorded:
  the receipt for a submitted term, the moment of adding for one added, moved to or re-added
  later), then by registration id (ADR-0008). A manual order (`accommodation_term_order`, F39-1)
  wins; someone it does not list goes right after everyone queued before them, and a re-added
  person leaves it.
- **Runs.** `accommodation_run` stores the rooms with the term's beds, the rules, every
  participant's answer, determination and effective value, the order with positions, the
  solver version and the proposal (or the conflict, or the error of a failed run). A
  confirmation will point to the run it used (F13-1).
- **Immutability.** A trigger refuses every UPDATE and DELETE of `accommodation_run` and
  `accommodation_intervention`; they are the evidence of a proposal and an order (F39-1).
- **Versions and scheduling (S3-01, spec v4 §5).** `accommodation_term_state` holds the term's
  `inputVersion`. Every change a run depends on bumps it in the same transaction: a saved
  registration, an executed change or gender correction in the term, a determination, a
  position change, a room edit (all terms of the event). A run stores the version it read and is current while they are equal. In the
  `automatic` mode a change sets `dueAt` 10 s ahead (each further change moves it); in the
  `manual` mode only "Přepočítat" sets it, to now.
- **Worker.** Every backend process polls the state rows for due evaluations and takes them
  with `FOR UPDATE SKIP LOCKED`, so at most one evaluation runs per term (`runningRunId`). A
  change while it runs bumps the version, so the stored result is stale at once and the next
  evaluation waits until the running one is stored. One left running for 2 minutes is taken
  again.
- **Determination (S3-01).** The organizer determines a value only for an answer that does
  not place the participant, with a reason, under the registration lock. The value is upserted
  in `accommodation_manual_value`, an `accommodation_intervention` of kind `manual_value`
  records the answer, the value before and after, and every term of the registration gets a
  new input version. F64's "Ubytování je potřeba určit ručně" shows only while a hard
  attribute applies and there is no effective value.
- **Position change (S3-03, F39-1).** The organizer places an unconfirmed person right before
  or after another one of the same queue, with a reason. Under the lock of the term's state
  row the move is checked against the `inputVersion` the organizer saw, the whole term order
  is upserted in `accommodation_term_order`, an `accommodation_intervention` of kind
  `position` records that version, the queue, the term and queue orders and the positions
  before and after, the target and the placement, and the term gets a new input version. A
  move made on an older version is refused, except the same move sent again, which finds its
  own record (one per version at most) and changes nothing.
- **Writers.** Rules are written by the rules settings; until then they have no rows. Answers to the hard attribute come from the registration: the
  F64 gender answer when the hard attribute is `gender`.
- **Room proposals (#365, phase-2 spec).** A room proposal lays out a term's confirmed
  participants in rooms and only proposes: it never changes a stored placement or a
  participation. `accommodation_room_proposal` stores the snapshot of its input and rules, the
  solver version, the layout with reasons, wish states, warnings and scores (or the error of a
  failed one), and the `layoutVersion` it read; a trigger keeps it immutable. The term state's
  `layoutVersion` is bumped by the layout changes of spec §7.1: rooms (every term), a
  confirmation, an answer, determination or change of a person confirmed in the term, a saved
  placement or lock (in its term and the person's other confirmed terms), a roommate wish
  (in the terms where both people are confirmed), and a change of the hard attribute or the soft
  preference list (every term of the event). Choosing a hard attribute also removes it from
  the soft preference list. Proposals are queued on the same row (`proposalDueAt`, `proposalRunning*`) and run by
  their own worker, one at a time per process; with `event.isRoomProposalAutomatic` (off for a
  new event) a layout change makes one due 10 s later. Turning it off drops the scheduled ones
  but keeps a "Navrhnout pokoje" the organizer asked for. In Free a due proposal is dropped;
  the payment that activates Premium again makes one due, in its own transaction, for every term
  with the automatic setting that changed since its last proposal or has none (ADR-0015). The organizer's view of a term shows
  its latest proposal, current while its `layoutVersion` equals the term's, against the saved
  placements it read. A proposal reads the saved placements and locks of `room_placement`
  (here and in the people's other terms) and the wishes of `roommate_wish` between the term's
  confirmed people. "Použít návrh" saves the rooms of every unlocked confirmed person of a
  current proposal in one transaction, or nothing. Like a manual placement it locks the
  event's terms in id order (its own `NO KEY UPDATE`, the others `KEY SHARE`); it then locks
  or creates every state row of the event in one ordered upsert before the version check,
  bumps the layout version and stores an immutable `accommodation_proposal_application` with
  its counts. Its
  `(termId, submissionKey)` answers a repeated request with the first result.

## 4. Field reference

### Organization / OrganizationMember

| Field                                          | Type                   | Notes                                                                                              |
| ---------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------- |
| `organization.name`                            | varchar(200), required | The only attribute in Sprint 2. No rename or delete.                                               |
| `organization.ownerId`                         | text FK `user`         | Creator. Unique with `lower(name)`; names are stored trimmed (CHECK) (S2-02).                      |
| `organization_member.(organizationId, userId)` | PK                     | Membership is the authorization check.                                                             |
| `organization_member.role`                     | enum `owner`           | The creator becomes `owner` in the same transaction as the organization. More roles come with F42. |

### OrganizationSubscription

Premium is the organization's subscription and covers all its events (ADR-0015). Every paid period is one row; a renewal or a scheduled change adds a row, so the history stays.

| Field                | Type                       | Notes                                                                                  |
| -------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| `organizationId`     | uuid FK `organization`     | Restrict on delete.                                                                    |
| `plan`               | enum `monthly` \| `yearly` | Both grant the same features; prices and Free limits live in `plans/domain`, not here. |
| `startsAt`, `endsAt` | timestamptz                | The period `[startsAt, endsAt)`. CHECK `endsAt > startsAt`.                            |

An exclusion constraint on `organizationId` and `tstzrange(startsAt, endsAt, '[)')` keeps one organization's periods from overlapping; a renewal may start where the previous period ends. `EntitlementsService` grants Premium when a period covers the moment of the check, otherwise Free; nothing is deleted when a period ends.

### SubscriptionPurchase

Confirming the summary in Nastavení organizace → Tarif a platby starts a purchase; only its succeeded simulated payment adds a period, in the same transaction (#651). No money is charged and no invoice is issued.

| Field            | Type                                        | Notes                                                                                   |
| ---------------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `organizationId` | uuid FK `organization`                      | Restrict on delete.                                                                     |
| `createdById`    | text                                        | The organizer who confirmed it.                                                         |
| `submissionKey`  | uuid, unique                                | From the client: a repeated confirmation returns the same purchase.                     |
| `plan`           | enum `monthly` \| `yearly`                  | A running subscription can only be renewed with its own plan; a change of plan is #655. |
| `amountMinor`    | int                                         | The price shown in the summary, from `plans/domain`. CHECK `> 0`.                       |
| `status`         | enum `pending` \| `succeeded` \| `failed`   | Completed once; a completed purchase returns its result unchanged.                      |
| `subscriptionId` | uuid? unique FK `organization_subscription` | The period it added. CHECK: set exactly when `succeeded`.                               |
| `completedAt`    | timestamptz?                                | CHECK: null exactly while `pending`. An activation's period starts here.                |

A payment locks the organization row (`FOR NO KEY UPDATE`), so two payments of one organization never read the same last period. An activation starts at the payment; a renewal while paid time remains starts where the last period ends. Each period lasts one calendar month or year in Europe/Prague, on the same day and time or the last day of a shorter month.

### FreeEventUsage

Free creates `FREE_LIMITS.events` events over the organization's life (#652, ADR-0016). Each event created in Free leaves one row; an event created with Premium leaves none and never counts later.

| Field            | Type                    | Notes                                                                 |
| ---------------- | ----------------------- | --------------------------------------------------------------------- |
| `organizationId` | uuid FK `organization`  | Restrict on delete. The count is per organization.                    |
| `eventId`        | uuid? unique FK `event` | Set null when the event is deleted: the row, and so the count, stays. |
| `createdAt`      | timestamptz             | For the record only: the count never expires.                         |

Creating an event locks the organization row (`FOR NO KEY UPDATE`), reads the plan and the count, and writes the event with its row in the same transaction, so two concurrent creates cannot both take the last event. `event.creationKey` (unique) makes a retry return the event it created instead of a second one.

### Event

| Field                             | Type                     | Notes                                                                                                                |
| --------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `organizationId`                  | uuid FK                  | Tenant.                                                                                                              |
| `publicId`                        | varchar(16) unique       | Public link id.                                                                                                      |
| `name`, `description`, `location` | required                 | Locked after `firstOpenedAt`.                                                                                        |
| `status`                          | enum `draft/open/closed` |                                                                                                                      |
| `firstOpenedAt`                   | timestamptz?             | Set once.                                                                                                            |
| `bankAccountPrefix`               | varchar(6)?              | Optional prefix, digits only.                                                                                        |
| `bankAccountNumber`, `bankCode`   | varchar(10)?, char(4)?   | Nullable until configured, required for opening. Validate digits and the Czech mod-11 checksum on prefix and number. |
| `paymentReminderDays`             | int?                     | `> 0`. Required for opening.                                                                                         |
| `creationKey`                     | uuid? unique             | The key of the create request; a retry returns this event (#652).                                                    |

### EventTerm, Room, RoomTermAvailability

| Field                                           | Type                              | Notes                                                                                                                     |
| ----------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `event_term.label`                              | varchar(100)                      | Free text ("1. turnus").                                                                                                  |
| `event_term.startDate/endDate`                  | date                              | Inclusive, no overlap per event (DB-enforced).                                                                            |
| `event_term.priceMinor`                         | int ≥ 0                           | Haléře.                                                                                                                   |
| `room.label`                                    | varchar(100)                      | `UNIQUE (eventId, label)`. Compare trimmed. Case-insensitive uniqueness would need a `lower(label)` unique index. See Q4. |
| `room_term_availability.baseBeds`, `.extraBeds` | int ≥ 0                           | Per room and term; kept while `isAvailable` is false, which adds no places. Individual beds are not modelled.             |
| `room_term_availability`                        | PK `(roomId, termId)` + `eventId` | The composite FKs pin room and term to the same event.                                                                    |

### Registration and RegistrationTerm

| Field                                     | Type                                  | Notes                                                                                           |
| ----------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `organizationId`, `eventId`               | uuid                                  | Composite FK to `event`.                                                                        |
| `participantAccountId`                    | uuid                                  | `UNIQUE (eventId, participantAccountId)`.                                                       |
| `submissionKey`                           | uuid unique                           | Idempotency.                                                                                    |
| `variableSymbol`                          | varchar(10) unique                    | Sequence default.                                                                               |
| `firstName`, `lastName`, `email`, `phone` | text                                  | Snapshot as submitted. Phone in E.164.                                                          |
| `receivedAt`                              | timestamptz default `now()`           | Server time. Ordering key.                                                                      |
| `paymentReminderAt`                       | timestamptz?                          | See §3.9.                                                                                       |
| `bankAccount*`, `paymentReminderDays`     | snapshot                              | Copied from the event.                                                                          |
| `registration_term.status`                | enum `pending/confirmed/waitlisted/…` | Per term, no aggregate. `pending`: awaits the organizer (S3-01). `cancelled`: released (§3.13). |
| `registration_term.priceMinor`            | int                                   | Price snapshot.                                                                                 |
| `registration_term.decidedAt`             | timestamptz                           | When the status was set.                                                                        |
| `registration.version`                    | int default 0                         | Bumped by every executed change; guards stale proposals (§3.13).                                |

### RegistrationQuestion, RegistrationQuestionOption, RegistrationAnswer (#485)

| Field                                        | Type                              | Notes                                                                       |
| -------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `registration_question.eventId`, `.position` | uuid, int                         | Form order, `position >= 0` (CHECK). Cascade with the event.                |
| `registration_question.label`, `.isRequired` | varchar(200), boolean             | Label not blank (CHECK). Required applies on submit and on the next change. |
| `registration_question_option.label`         | varchar(100)                      | Not blank (CHECK); `UNIQUE (id, questionId)` for the answer FK.             |
| `registration_answer` PK                     | `(registrationId, questionId)`    | One answer per question; no row is no answer.                               |
| `registration_answer.(questionId, eventId)`  | FK `registration_question`        | `RESTRICT`: an answered question stays. Same event as the registration.     |
| `registration_answer.(optionId, questionId)` | FK `registration_question_option` | `RESTRICT`: a chosen option stays; it belongs to the answered question.     |

### RegistrationChange

| Field                       | Type                                     | Notes                                                                                                                    |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `registrationId`, `eventId` | uuid                                     | Composite FK to `registration (id, eventId)`.                                                                            |
| `status`                    | enum `pending/applied/approved/rejected` | One `pending` per registration (partial unique index).                                                                   |
| `proposal`                  | jsonb                                    | Names, phone, term moves with waitlist consent, cancelled term ids.                                                      |
| `summary`                   | jsonb                                    | Original and proposed values, terms, price and balance; frozen on decision. Never the health text, only `health` (#561). |
| `createdAt`, `decidedAt`    | timestamptz, timestamptz?                | `decidedAt` is null exactly while `pending` (CHECK).                                                                     |

### TransportBoarding

A traveller marked as boarded on one journey of the shared transport (S6-02). Unmarking deletes the row. The journeys are derived from the confirmed terms (Doprava, S5-03), so a row counts only while its registration is on that journey's shared list and the journey still has its date; any other row is kept but neither shown nor counted. It changes no participation, payment, capacity or room.

| Field                                               | Type                                | Notes                                                                    |
| --------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `registrationId`, `termId`, `direction`, `tripDate` | uuid, uuid, enum `there/back`, date | Primary key: the person and the journey. Date: the term's start or end.  |
| `eventId`                                           | uuid                                | Composite FKs pin registration and term to the same event; both cascade. |
| `boardedById`, `boardedAt`                          | text, timestamptz                   | Who marked it and when; marking again keeps the first.                   |

### Accommodation evaluation

| Field                                                | Type                                    | Notes                                                                     |
| ---------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------- |
| `accommodation_rules.hardAttribute`                  | varchar(64)?                            | Null: no hard attribute.                                                  |
| `accommodation_rules.nonDeterminingValues`           | varchar(100)[]                          | Answers that do not determine a room.                                     |
| `accommodation_rules.softAttributes`                 | varchar(64)[]                           | Most important first (phase 2).                                           |
| `accommodation_manual_value.value`, `.basedOnAnswer` | varchar(100), varchar(100)?             | Valid only while the answer equals `basedOnAnswer`. One per registration. |
| `accommodation_manual_value.reason`                  | varchar(500)                            | Not blank (CHECK).                                                        |
| `accommodation_manual_value.attribute`               | varchar(64)                             | The hard attribute it was made for; ignored under another (#485).         |
| `accommodation_term_order.registrationIds`           | uuid[]                                  | The manual order of the term.                                             |
| `accommodation_intervention.kind`                    | enum `position/manual_value`            | `termId` set exactly for `position` (CHECK). Reason not blank. Immutable. |
| `accommodation_intervention.before`, `.after`        | jsonb                                   | Order or value before and after.                                          |
| `accommodation_run.status`                           | enum `solved/infeasible/timeout/failed` | `result` null and `error` set exactly when `failed` (CHECK). Immutable.   |
| `accommodation_run.input`, `.result`                 | jsonb, jsonb?                           | Snapshot of everything the run decided from; the proposal.                |
| `accommodation_run.triggeredById`, `.solverVersion`  | text?, varchar(64)                      | Null author: the system.                                                  |
| `accommodation_run.inputVersion`                     | int                                     | The term version it read; current while equal.                            |
| `accommodation_term_state.inputVersion`              | int default 0                           | Bumped with every input change. No row: 0.                                |
| `accommodation_term_state.dueAt`, `.requestedById`   | timestamptz?, text?                     | Next evaluation; who asked (null: system).                                |
| `accommodation_term_state.running*`                  | uuid?, int?, text?, timestamptz?        | The evaluation in progress; all null or set.                              |
| `event.accommodationEvaluationMode`                  | enum `automatic/manual`                 | `automatic` (default) schedules after changes.                            |
| `room_publication.(termId, eventId)`                 | PK `termId`, FK `event_term`            | Row: the term's rooms are published to its participants (S4-02).          |
| `room_publication.publishedAt`, `.publishedById`     | timestamptz, text FK `user`             | Kept by a repeated publish; deleting the row takes it back.               |

### Payment

| Field                              | Type        | Notes                           |
| ---------------------------------- | ----------- | ------------------------------- |
| `organizationId`, `registrationId` | uuid        | Composite FK to `registration`. |
| `amountMinor`                      | int > 0     |                                 |
| `receivedOn`                       | date        | Not in the future (service).    |
| `submissionKey`                    | uuid unique | Double-submit protection.       |
| `recordedById`                     | user id     | Organizer who recorded it.      |

### BankTransaction

Only incoming movements of an imported statement are stored; an invalid movement rejects the whole file, and so does a statement that names no account. Importing does not create `payment` rows or change any balance; pairing does (F24).

A movement is identified by the statement's account and the bank's id ([ADR-0010](../adr/0010-bank-movement-credited-once.md)). The same statement may be imported into several events of the organization; each keeps its own row, but only one of them may be credited. A movement imported before the account was read has `sourceAccount = null` and counts as the same movement as any other with its bank id in the organization.

| Field                                                | Type                                                | Notes                                                                                          |
| ---------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `organizationId`, `eventId`                          | uuid                                                | Composite FK to `event`.                                                                       |
| `sourceAccount`                                      | varchar(30)?                                        | The statement's account, `prefix-number/bank` without leading zeros (CHECK); null before #573. |
| `bankTransactionId`                                  | varchar(40), unique with `eventId`, `sourceAccount` | The bank's id of the movement; a repeated import skips it, also one stored without an account. |
| `bookedOn`                                           | date                                                | As in the statement.                                                                           |
| `amountMinor`                                        | int > 0                                             | CHECK.                                                                                         |
| `variableSymbol`                                     | varchar(10)?                                        | Digits only (CHECK).                                                                           |
| `counterpartyAccount`, `counterpartyName`, `message` | varchar(60)?, (200)?, (500)?                        | As in the statement, for pairing by hand.                                                      |
| `importedById`, `importedAt`                         | user id, timestamptz                                | Who imported it and when.                                                                      |

### BankMovementCredit

| Field                                                  | Type                                             | Notes                                               |
| ------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------- |
| `organizationId`, `sourceAccount`, `bankTransactionId` | uuid, varchar(30)?, varchar(40); unique together | The movement. Null account: one stored before #573. |
| `paymentId`                                            | uuid unique                                      | FK to `payment`; the payment that credits it.       |

Pairing (by variable symbol or by hand) runs in one transaction: it takes `pg_advisory_xact_lock` on the organization and the bank id, checks the credits of the movement (a null account on either side matches any account), and creates the `payment` and its credit row. The lock serializes every pairing of one movement, including those without an account, which the unique index (nulls distinct) cannot; the unique index backs the movements with an account. A refused pairing returns 409 `transaction_already_paired` and changes no balance. The queue and the pairing by variable symbol leave out a movement credited in another event.

### BankMovementConflict

Filled once by the migration that introduced the credits: when one movement was already credited by several payments, the oldest became its credit and each other payment is listed here with the credit's payment (`creditPaymentId`). No payment is changed or deleted; the operator decides.

### RateLimitHit

Public requests are limited per client IP and event (ADR-0011): at most N accepted requests in any window. Each accepted request stores one row per limit it counts towards; a refused one stores none.

| Field | Type         | Notes                                                                            |
| ----- | ------------ | -------------------------------------------------------------------------------- |
| `key` | varchar(100) | The limit's name and an HMAC of its subject (IP, IP and event, or event). No IP. |
| `at`  | timestamptz  | When the request was accepted.                                                   |

A check takes `pg_advisory_xact_lock` on every key of the request in one order, counts the rows in each window and inserts its rows only if all have room, so instances share the counts. Rows older than 24 hours, the longest window allowed, are deleted as new requests come in.

## 5. Key flows against the model

**Organizer creates an organization (S2-02).** One transaction inserts
`organization` and `organization_member(role = owner)`.

**Submit registration (S2-07/08/09/15):**

1. Validate the DTO and load the event by `publicId`. If `status ≠ open`, return
   `409 registration closed`. Check that the selected terms belong to the event.
2. Transaction:
   1. Upsert `participant_account` by normalized e-mail.
   2. If a registration with this `submissionKey` exists, return it (idempotent
      retry).
   3. Lock the selected `event_term` rows (`ORDER BY id FOR UPDATE`).
   4. Insert `registration` with the snapshot of event payment settings. A unique
      violation on `(eventId, participantAccountId)` returns the "already registered"
      response.
   5. Insert each `registration_term` as `pending` (price snapshot). Nothing is due
      yet, so `paymentReminderAt` stays `NULL` until a confirmation (S3-01).
3. After commit: create a magic link, insert `email_delivery(pending)`, send through
   Resend, and update the status. Return the saved result read back from the database,
   never an optimistic one.

**Edit a room (S2-05).** Transaction: lock the old ∪ new availability terms, apply the
change, recompute capacity for those terms, and roll back with a field error if any term
would have `capacity < confirmed`.

**Record a payment (S2-12).** Load the registration with `organizationId` from context,
then insert `payment` (a unique `submissionKey` violation returns the existing row).
Return the recomputed balance.

**Participant login (S2-13).** Normalize the e-mail. If an account exists, insert a
`participant_magic_link` row with a hashed token and send the e-mail. The response is
always identical. On click, consume the token atomically, insert a
`participant_session`, and set an HttpOnly cookie. Participant queries are always
filtered by `participantAccountId` from the session.

## 6. Indexes

| Index                                                      | Serves                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------ |
| `event (organizationId, createdAt)`                        | Event list of an organization.                         |
| `event_term (eventId, startDate)`                          | Terms of an event in date order.                       |
| `room_term_availability (termId)`                          | Capacity per term.                                     |
| `registration (eventId, receivedAt)`                       | Registration list, default order.                      |
| `registration (participantAccountId)`                      | Participant portal.                                    |
| `registration_term (termId, status)`                       | Occupancy counts, filters, capacity checks under lock. |
| `registration_change (registrationId, createdAt)`          | History of one registration.                           |
| `registration_change (eventId, status, createdAt)`         | Organizer's Ke schválení queue.                        |
| `accommodation_run (termId, startedAt)`                    | Latest proposal of a term.                             |
| `accommodation_intervention (eventId, createdAt)`          | Intervention history of an event.                      |
| `payment (registrationId)`                                 | Balance.                                               |
| `bank_transaction (eventId, bookedOn)`                     | Received transactions of an event, newest first.       |
| `bank_transaction (organizationId, bankTransactionId)`     | Copies of a movement in the organization's events.     |
| `participant_magic_link (participantAccountId, createdAt)` | Rate limiting.                                         |
| `email_delivery (status, createdAt)`                       | Operator view of failures.                             |
| `rate_limit_hit (key, at)`                                 | Requests of one limit in its window.                   |
| `rate_limit_hit (at)`                                      | Deleting hits no window counts.                        |

## 7. Prisma schema

Added on top of the BetterAuth models in `schema.prisma`. `User` only gains two back-relation fields,
and no BetterAuth column changes (R14). Validated with `prisma validate` (Prisma 7.9).

```prisma
// --- existing User: add back-relations only ---
model User {
  // …existing fields unchanged…
  organizationMemberships OrganizationMember[]
  recordedPayments        Payment[]
}

// ─── Organizations & tenancy ────────────────────────────────────────────────

enum OrganizationRole {
  owner

  @@map("organization_role")
}

model Organization {
  id        String   @id @default(uuid(7)) @db.Uuid
  name      String   @db.VarChar(200)
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @db.Timestamptz(3)

  members       OrganizationMember[]
  events        Event[]
  registrations Registration[]
  payments      Payment[]

  @@map("organization")
}

model OrganizationMember {
  organizationId String           @db.Uuid
  userId         String
  role           OrganizationRole @default(owner)
  createdAt      DateTime         @default(now()) @db.Timestamptz(3)

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  user         User         @relation(fields: [userId], references: [id], onDelete: Restrict)

  @@id([organizationId, userId])
  @@index([userId])
  @@map("organization_member")
}

// ─── Events, terms, accommodation ───────────────────────────────────────────

enum EventStatus {
  draft
  open
  closed

  @@map("event_status")
}

model Event {
  id             String      @id @default(uuid(7)) @db.Uuid
  organizationId String      @db.Uuid
  publicId       String      @unique @db.VarChar(16)
  name           String      @db.VarChar(200)
  description    String      @db.Text
  location       String      @db.VarChar(300)
  status         EventStatus @default(draft)
  firstOpenedAt  DateTime?   @db.Timestamptz(3)

  bankAccountPrefix String? @db.VarChar(6)
  bankAccountNumber String? @db.VarChar(10)
  bankCode          String? @db.Char(4)
  paymentReminderDays    Int?

  createdAt DateTime @default(now()) @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @db.Timestamptz(3)

  organization       Organization           @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  terms              EventTerm[]
  rooms              Room[]
  roomAvailabilities RoomTermAvailability[]
  registrations      Registration[]
  registrationTerms  RegistrationTerm[]

  @@unique([id, organizationId])
  @@index([organizationId, createdAt])
  @@map("event")
}

model EventTerm {
  id         String   @id @default(uuid(7)) @db.Uuid
  eventId    String   @db.Uuid
  label      String   @db.VarChar(100)
  startDate  DateTime @db.Date
  endDate    DateTime @db.Date
  priceMinor Int
  createdAt  DateTime @default(now()) @db.Timestamptz(3)
  updatedAt  DateTime @updatedAt @db.Timestamptz(3)

  event              Event                  @relation(fields: [eventId], references: [id], onDelete: Restrict)
  roomAvailabilities RoomTermAvailability[]
  registrationTerms  RegistrationTerm[]

  @@unique([id, eventId])
  @@index([eventId, startDate])
  @@map("event_term")
}

model Room {
  id        String   @id @default(uuid(7)) @db.Uuid
  eventId   String   @db.Uuid
  label     String   @db.VarChar(100)
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @db.Timestamptz(3)

  event          Event                  @relation(fields: [eventId], references: [id], onDelete: Restrict)
  availabilities RoomTermAvailability[]

  @@unique([id, eventId])
  @@unique([eventId, label])
  @@map("room")
}

model RoomTermAvailability {
  roomId  String @db.Uuid
  termId  String @db.Uuid
  eventId String @db.Uuid

  room  Room      @relation(fields: [roomId, eventId], references: [id, eventId], onDelete: Cascade)
  term  EventTerm @relation(fields: [termId, eventId], references: [id, eventId], onDelete: Cascade)
  event Event     @relation(fields: [eventId], references: [id], onDelete: Restrict)

  @@id([roomId, termId])
  @@index([termId])
  @@map("room_term_availability")
}

// ─── Participants & access ──────────────────────────────────────────────────

model ParticipantAccount {
  id        String   @id @default(uuid(7)) @db.Uuid
  email     String   @unique @db.VarChar(320) // normalized: trimmed + lower-case
  createdAt DateTime @default(now()) @db.Timestamptz(3)

  // Optional profile (S4-08): prefills a new registration, never changed by one.
  firstName String? @db.VarChar(100)
  lastName  String? @db.VarChar(100)
  phone     String? @db.VarChar(16) // E.164

  registrations Registration[]
  magicLinks    ParticipantMagicLink[]
  sessions      ParticipantSession[]
  emails        EmailDelivery[]

  @@map("participant_account")
}

model ParticipantMagicLink {
  id                   String    @id @default(uuid(7)) @db.Uuid
  participantAccountId String    @db.Uuid
  tokenHash            String    @unique @db.Char(64) // SHA-256 hex
  expiresAt            DateTime  @db.Timestamptz(3)
  consumedAt           DateTime? @db.Timestamptz(3)
  createdAt            DateTime  @default(now()) @db.Timestamptz(3)

  participantAccount ParticipantAccount @relation(fields: [participantAccountId], references: [id], onDelete: Cascade)

  @@index([participantAccountId, createdAt])
  @@map("participant_magic_link")
}

model ParticipantSession {
  id                   String    @id @default(uuid(7)) @db.Uuid
  participantAccountId String    @db.Uuid
  tokenHash            String    @unique @db.Char(64)
  expiresAt            DateTime  @db.Timestamptz(3)
  revokedAt            DateTime? @db.Timestamptz(3)
  createdAt            DateTime  @default(now()) @db.Timestamptz(3)

  participantAccount ParticipantAccount @relation(fields: [participantAccountId], references: [id], onDelete: Cascade)

  @@index([participantAccountId])
  @@map("participant_session")
}

// ─── Registrations ──────────────────────────────────────────────────────────

enum ParticipationStatus {
  pending
  confirmed
  waitlisted
  cancelled

  @@map("participation_status")
}

model Registration {
  id                   String @id @default(uuid(7)) @db.Uuid
  organizationId       String @db.Uuid
  eventId              String @db.Uuid
  participantAccountId String @db.Uuid
  submissionKey        String @unique @db.Uuid
  payloadHash          String @db.Char(64) // SHA-256 hex of the normalized submission (§3.7)
  variableSymbol       String @unique @default(dbgenerated("(nextval('registration_variable_symbol_seq'::regclass))::text")) @db.VarChar(10)

  firstName String @db.VarChar(100)
  lastName  String @db.VarChar(100)
  email     String @db.VarChar(320) // as submitted
  phone     String @db.VarChar(16)  // E.164

  receivedAt   DateTime  @default(now()) @db.Timestamptz(3)
  paymentReminderAt DateTime? @db.Timestamptz(3)

  // snapshot of event payment settings at receipt
  bankAccountPrefix String? @db.VarChar(6)
  bankAccountNumber String  @db.VarChar(10)
  bankCode          String  @db.Char(4)
  paymentReminderDays    Int

  organization       Organization       @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  event              Event              @relation(fields: [eventId, organizationId], references: [id, organizationId], onDelete: Restrict)
  participantAccount ParticipantAccount @relation(fields: [participantAccountId], references: [id], onDelete: Restrict)
  terms              RegistrationTerm[]
  payments           Payment[]
  emails             EmailDelivery[]

  @@unique([eventId, participantAccountId])
  @@unique([id, eventId])
  @@unique([id, organizationId])
  @@index([eventId, receivedAt])
  @@index([participantAccountId])
  @@map("registration")
}

model RegistrationTerm {
  registrationId String              @db.Uuid
  termId         String              @db.Uuid
  eventId        String              @db.Uuid
  status         ParticipationStatus
  priceMinor     Int
  decidedAt      DateTime            @db.Timestamptz(3)

  registration Registration @relation(fields: [registrationId, eventId], references: [id, eventId], onDelete: Restrict)
  term         EventTerm    @relation(fields: [termId, eventId], references: [id, eventId], onDelete: Restrict)
  event        Event        @relation(fields: [eventId], references: [id], onDelete: Restrict)

  @@id([registrationId, termId])
  @@index([termId, status])
  @@map("registration_term")
}

// ─── Payments ───────────────────────────────────────────────────────────────

model Payment {
  id             String   @id @default(uuid(7)) @db.Uuid
  organizationId String   @db.Uuid
  registrationId String   @db.Uuid
  submissionKey  String   @unique @db.Uuid
  amountMinor    Int
  receivedOn     DateTime @db.Date
  recordedById   String
  createdAt      DateTime @default(now()) @db.Timestamptz(3)

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  registration Registration @relation(fields: [registrationId, organizationId], references: [id, organizationId], onDelete: Restrict)
  recordedBy   User         @relation(fields: [recordedById], references: [id], onDelete: Restrict)

  @@index([registrationId])
  @@map("payment")
}

// ─── Outbound e-mail log ────────────────────────────────────────────────────

enum EmailType {
  registration_confirmation
  participant_magic_link

  @@map("email_type")
}

enum EmailDeliveryStatus {
  pending
  accepted
  failed

  @@map("email_delivery_status")
}

model EmailDelivery {
  id                   String              @id @default(uuid(7)) @db.Uuid
  type                 EmailType
  status               EmailDeliveryStatus @default(pending)
  recipientEmail       String              @db.VarChar(320)
  registrationId       String?             @db.Uuid
  participantAccountId String?             @db.Uuid
  providerMessageId    String?             @db.VarChar(100)
  errorMessage         String?             @db.VarChar(1000) // sanitized, never contains tokens
  createdAt            DateTime            @default(now()) @db.Timestamptz(3)
  updatedAt            DateTime            @updatedAt @db.Timestamptz(3)

  registration       Registration?       @relation(fields: [registrationId], references: [id], onDelete: Restrict)
  participantAccount ParticipantAccount? @relation(fields: [participantAccountId], references: [id], onDelete: Restrict)

  @@index([registrationId])
  @@index([status, createdAt])
  @@map("email_delivery")
}
```

## 8. Hand-written migration SQL

Prisma does not generate these statements; they are part of the domain migration. The
extension and the sequence are created **before** the tables, because `registration`
uses the sequence as a default. The `dbgenerated` default in §7 is written exactly as
Postgres stores it (`::regclass`), otherwise `prisma migrate dev` sees drift. Prisma
ignores CHECK and EXCLUDE constraints when diffing, so later migrations keep them.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SEQUENCE registration_variable_symbol_seq START 1000001;

-- event
ALTER TABLE "event"
  ADD CONSTRAINT event_first_opened_chk CHECK ("status" = 'draft' OR "firstOpenedAt" IS NOT NULL),
  ADD CONSTRAINT event_reminder_days_chk     CHECK ("paymentReminderDays" IS NULL OR "paymentReminderDays" > 0),
  ADD CONSTRAINT event_bank_code_chk    CHECK ("bankCode" IS NULL OR "bankCode" ~ '^[0-9]{4}$'),
  ADD CONSTRAINT event_bank_number_chk  CHECK ("bankAccountNumber" IS NULL OR "bankAccountNumber" ~ '^[0-9]{2,10}$'),
  ADD CONSTRAINT event_bank_prefix_chk  CHECK ("bankAccountPrefix" IS NULL OR "bankAccountPrefix" ~ '^[0-9]{1,6}$');

-- event_term
ALTER TABLE "event_term"
  ADD CONSTRAINT event_term_dates_chk CHECK ("endDate" >= "startDate"),
  ADD CONSTRAINT event_term_price_chk CHECK ("priceMinor" >= 0),
  ADD CONSTRAINT event_term_no_overlap EXCLUDE USING gist (
    "eventId" WITH =,
    daterange("startDate", "endDate", '[]') WITH &&
  );

-- room
ALTER TABLE "room_term_availability" ADD CONSTRAINT room_term_availability_base_beds_chk CHECK ("baseBeds" >= 0);
ALTER TABLE "room_term_availability" ADD CONSTRAINT room_term_availability_extra_beds_chk CHECK ("extraBeds" >= 0);

-- registration
ALTER TABLE "registration"
  ADD CONSTRAINT registration_vs_chk          CHECK ("variableSymbol" ~ '^[0-9]{1,10}$'),
  ADD CONSTRAINT registration_reminder_days_chk    CHECK ("paymentReminderDays" > 0),
  ADD CONSTRAINT registration_bank_code_chk   CHECK ("bankCode" ~ '^[0-9]{4}$'),
  ADD CONSTRAINT registration_bank_number_chk CHECK ("bankAccountNumber" ~ '^[0-9]{2,10}$'),
  ADD CONSTRAINT registration_bank_prefix_chk CHECK ("bankAccountPrefix" IS NULL OR "bankAccountPrefix" ~ '^[0-9]{1,6}$');
ALTER SEQUENCE registration_variable_symbol_seq OWNED BY "registration"."variableSymbol";

-- registration_term / payment
ALTER TABLE "registration_term" ADD CONSTRAINT registration_term_price_chk CHECK ("priceMinor" >= 0);
ALTER TABLE "payment"           ADD CONSTRAINT payment_amount_chk          CHECK ("amountMinor" > 0);

-- email_delivery (§3.11)
ALTER TABLE "email_delivery" ADD CONSTRAINT email_delivery_target_chk CHECK (
  ("type" <> 'registration_confirmation' OR "registrationId" IS NOT NULL) AND
  ("type" <> 'participant_magic_link' OR "participantAccountId" IS NOT NULL)
);
```

## 9. Isolated test and seed data

T1 requires a reproducible way to create isolated data.

- **Factories** (`apps/backend/src/testing/factories.ts`, excluded from the build):
  `createOrganizer()`, `createOrganization()`, `createEvent({ terms, rooms })`,
  `createRegistration({ terms: [{ term, status }] })` and `createPayment()`. Every call
  uses a unique suffix for names, e-mails and keys, so tests can run in parallel against
  one database without truncation. There are no domain services yet, so the factories
  write through Prisma and take the participation outcome as input. When the S2-02,
  S2-04 and S2-08 services exist, the factories should call them, so tests exercise the
  same rules as production. Concurrency tests (T4) open separate Prisma clients and fire
  the submits with `Promise.all`.
- **Database tests** (`*.db-spec.ts`, currently
  `src/core/prisma/schema-constraints.db-spec.ts`) check every constraint in §8 and the
  composite tenant keys of §3.2 against a real database. They are not part of
  `pnpm backend test`, because CI has no database yet (T4). Run them against a migrated
  database: `DATABASE_URL=… pnpm backend test:db` (without the variable the backend
  `.env` is used). Verification for T1: create an empty database, `prisma migrate
deploy`, `pnpm backend seed` twice, then `pnpm backend test:db`.
- **Seed** (`src/scripts/seed/seed/seed-database.ts`, used by `pnpm dev` and staging
  demo data) contains fictional data only. It is idempotent: organizers are matched by
  e-mail (created through BetterAuth sign-up), participant accounts by e-mail and every
  other row by a fixed id. Organizer password: `SEED_PASSWORD`; only with
  `NODE_ENV=development` or `test` it falls back to `akcio-demo-heslo`. Elsewhere
  (staging) the seed refuses to run without it, so the public demo password never
  opens a deployed environment.
  - Two organizers, `org-a@example.test` and `org-b@example.test`. A owns _Spolek Jasan_
    and _Sportovní klub Modrá_ (switcher), B owns _Horský spolek Horizont_.
  - _Letní tábor 2027_ (open, `/e/demo-letni`): 1. turnus with two rooms (2 + 3 beds,
    capacity 5, 3 confirmed), 2. turnus with one bed, full, 2 waitlisted, and a free
    one-day term. Plus a draft event and a closed event, and a draft in the second
    organization.
  - Registrations: confirmed only (partial payment), both terms confirmed (paid
    exactly), mixed confirmed + waitlisted (unpaid), waitlisted only (nothing due),
    free term only with a payment (overpaid).
  - Organization B has its own open event with two registrations.
  - `jana.novakova@example.test` has registrations in both organizations' events, to
    test the portal across tenants.

## 10. Open questions for the PM / team

These do not block the schema. Each has a default chosen in this design, which the PM
confirms or changes.

| #   | Question                                                                                                                                              | Default in this design                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | Is the reminder date "confirmation + N × 24 h" or "same wall-clock time N days later in Europe/Prague"? The two differ by an hour across DST changes. | Same wall-clock time in Europe/Prague.                                                                                                                                                                                         |
| Q2  | Is a sequential VS acceptable? It reveals the approximate registration volume.                                                                        | Sequential from 1000001.                                                                                                                                                                                                       |
| Q3  | Is e-mail identity case-insensitive (`Jan@x.cz` = `jan@x.cz`)?                                                                                        | Yes. Trimmed and lower-cased for the account key, original kept on the registration.                                                                                                                                           |
| Q4  | Is room label uniqueness case-insensitive ("Pokoj 1" vs "pokoj 1")?                                                                                   | Case-sensitive after trimming.                                                                                                                                                                                                 |
| Q5  | When everything is waitlisted, is "no reminder date" correct? Does the e-mail and portal omit the reminder date?                                      | `paymentReminderAt = NULL`, nothing shown.                                                                                                                                                                                     |
| Q6  | What are the rate limits for magic-link requests per e-mail and per IP?                                                                               | 3 per 15 min per account. Needs PM/QA sign-off.                                                                                                                                                                                |
| Q7  | Is the payment date "not in the future" judged in Europe/Prague?                                                                                      | Yes.                                                                                                                                                                                                                           |
| Q8  | What is the retention and deletion policy for participant data (GDPR)?                                                                                | Not modelled in Sprint 2. Everything uses `RESTRICT` deletes. A cleared health note leaves no copy (#561); its retention after the event is proposed in [health-data-retention.md](health-data-retention.md), awaiting the PM. |

## 11. Evolution towards the full MVP

The Sprint 2 model is meant to be extended rather than replaced. Expected changes per
backlog feature. Where a row says _prototype_, a throwaway implementation of the full
backlog (retrospective in [implementation-retrospective](../notes/implementation-retrospective.md))
found that variant simpler than the original sketch. Treat it as a starting point that
the PM still has to confirm, not a decision.

| Feature                                                    | Model change                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F02, F09-2: registration windows, age-group windows        | `Event.registrationOpensAt/ClosesAt`, later a `RegistrationWindow(eventId, ageGroup, opensAt, closesAt)` table.                                                                                                                                                                                                                                                    |
| F07, F28, F44: versioned T&C, cancellation rules, consents | Immutable versioned documents plus `RegistrationConsent(registrationId, …, grantedAt, revokedAt)`. Prototype: three tables (participation terms, cancellation policy as structured tiers, consent definitions) instead of one generic `DocumentVersion`.                                                                                                           |
| F08: participant types                                     | `ParticipantType(eventId, …)` + per-type price on terms. `RegistrationTerm.priceMinor` already snapshots the applied price.                                                                                                                                                                                                                                        |
| F09-1: minors, guardians                                   | `Registration.birthDate` (nullable, Sprint 2 rows have none) + guardian columns on `Registration`. Prototype: no separate guardian table.                                                                                                                                                                                                                          |
| F10, F29: edits, cancellation, fees                        | `ParticipationStatus += cancelled` (row kept, frees capacity under the term lock; done in F35-2a, §3.13). Fees: prototype stored one `Registration.cancellationFeeMinor` (balance = fee − payments once cancelled), which covered F29. Move to a `RegistrationCharge` ledger only if several fees or adjustments per registration appear.                          |
| F11: staff reservations                                    | Prototype: `Room.staffReservedBeds` (≤ bedCount) and `Room.isAccessible`, not per term, because no story varies them by term. Capacity becomes a feasibility check (staff × accessible classes), see §3.6.                                                                                                                                                         |
| F12, F20: rules and automation switches                    | Prototype: plain columns on `Event` instead of a separate settings table, because settings are always read with the event.                                                                                                                                                                                                                                         |
| F13, F14-1: manual approval                                | `ParticipationStatus += pending` plus `RegistrationTerm.isManual`, so that manual decisions are never overridden by automatic promotion. Decisions use the term lock.                                                                                                                                                                                              |
| F14-2, F19: room assignment with locks                     | `RoomAssignment(registrationTermId, roomId, isLocked, assignedBy)`. Bed count per room per term is enforced under the same lock.                                                                                                                                                                                                                                   |
| F16: waitlist promotion                                    | `ParticipationStatus += offered` + `offerExpiresAt`. Order by `receivedAt`. `offered` holds a bed, and expiry or decline becomes `cancelled`.                                                                                                                                                                                                                      |
| F18: private needs                                         | Separate `RegistrationPrivateNote` table so permission checks are per table.                                                                                                                                                                                                                                                                                       |
| F21, F34: QR payment                                       | Derived from the snapshot account + VS + balance (SPAYD string). No storage needed.                                                                                                                                                                                                                                                                                |
| F23, F24: bank import and matching                         | `BankImport`, `BankTransaction` with `UNIQUE (eventId, externalId)` (the bank's transaction id, so overlapping statements never double a payment, which a file hash would not prevent), and `Payment.source = manual/bank` + `bankTransactionId UNIQUE`. Bank payments have no organizer, so `Payment.recordedById` stays required: keep the importing user there. |
| F25, F27, F46: reminders and debt alerts                   | `ReminderPolicy(eventId, …)`, `ReminderSent(registrationId, sequenceNo) UNIQUE` (no double send), `EmailType += payment_reminder`.                                                                                                                                                                                                                                 |
| F38: notes                                                 | `RegistrationNote(registrationId, authorId, body, createdAt)`.                                                                                                                                                                                                                                                                                                     |
| F39: history                                               | Append-only `AuditEvent(organizationId, entity, entityId, actorType, actorId, action, diff JSONB, at)`. Written in the same transaction as the change; a trigger rejects UPDATE and DELETE. Build it **before** the change features (F10, F29, F30, F35) so they record history from their first commit. Values of private fields are never stored.                |
| F40, F42, F43: team, roles, invitations                    | `OrganizationRole += admin/member/…`, `EventAccess(memberId, eventId)`, `Permission` matrix per role/module, `Invitation(email, tokenHash, expiresAt, acceptedAt, revokedAt)`. Removing a member deletes the membership, and history keeps `actorId`.                                                                                                              |
| F54–F56: catalog                                           | `Event.publishedAt`, `showAvailability` flag, filter fields (age group, tags). `publicId` already provides the permanent link.                                                                                                                                                                                                                                     |
