# ADR-0014: Send transactional e-mails from the database with leases and bounded retries

- **Proposed:** 2026-12-11
- **Deciders:** tech lead
- **Related:** #565, #566, #533

## Context

Confirmations and participant updates are saved as `email_delivery` rows in the
transaction of the event they report, but were sent only by the request that
saved them. A restart between the commit and the send left the row `pending`
for good, a message abandoned in `sending` was never taken over, and every
failure was final. Nobody, including the organizer, could tell which messages
had failed. More than one backend instance may run, so two of them must not
send the same message.

The SMTP provider gives no delivery proof. A send can end with an unknown
result: the process dies or the connection breaks after the message was handed
over.

## Decision

- **The row is the queue.** A periodic scan, run by every backend (and once at
  start), sends the confirmations and participant updates that are due. The
  request that saved the event still sends at once.
- **One sender per message.** A sender claims a delivery in one SQL statement:
  `status = sending`, `attempts + 1`, `leaseExpiresAt = now + 5 min`. Of
  concurrent claims one wins. A `sending` row whose lease ran out belongs to a
  sender that died and is claimed again. Every later transition (accepted,
  retry, failed) names its attempt number, so a sender that lost its lease
  cannot overwrite the one that took over.
- **Bounded retries.** A temporary failure (a 4xx reply, network error,
  timeout) returns the row to `pending` with `nextAttemptAt` after 1 min,
  5 min, 30 min and 2 h; the fifth failed attempt, a 5xx reply or a message
  that cannot be built ends as `failed`. A lease that runs out on the last
  attempt also ends as `failed` (`abandoned`). The final state and a safe
  `errorCode` stay on the row.
- **An attempt never overlaps another.** While an attempt works, it renews
  its lease, so a takeover only follows a sender that died. Preparing the
  message (everything before the mailer call) is given up after 2 minutes and
  retried later. A promise race cannot stop work, so the mailer call goes
  through a gate that refuses once the attempt was given up or lost its lease:
  a late preparation can no longer send. The gate also checks, in the same
  statement that renews the lease, that this attempt still owns the delivery,
  which covers a worker that stalled between claiming and preparing. A mailer call that has started is
  awaited, bounded by the SMTP socket timeouts, and its lease keeps being
  renewed meanwhile.
- **Updates keep their order.** An update is not sent while an older update
  of the same registration is pending or sending; candidates held back this
  way are left out of a recovery batch before its limit applies, and the
  claim checks the same rule atomically.
- **Unknown outcome is sent again.** If the result of a send is unknown, the
  message is sent again after its lease. Delivery is at-least-once: a message
  may arrive twice, but is never silently lost. "Accepted" only means the
  provider took the message; the UI never calls it delivered.
- **Magic links are not retried.** Only the hash of the token is stored, so
  the message cannot be rebuilt. A magic-link send that never settled is
  marked `failed` after 10 minutes, and the participant asks for a new link.
- **Visibility.** The organizer sees registrations with a failed message in
  K vyřízení and the messages of a registration in its history. The API
  returns type, recipient, time, state and `errorCode`, never provider text,
  tokens, content or health data. A failed message stays listed: a later
  accepted message of the same type may report a different event, so it never
  hides it. Only a successful send of that same message (a future manual
  resend) or an explicitly linked replacement may clear it.

Details are in [data-model.md](../architecture/data-model.md) §3.11 and
`apps/backend/src/core/email/delivery-policy.ts`.

## Alternatives considered

- **A queue service (Redis, a job library):** a new dependency and operational
  burden for a volume the database handles; the row already is the record the
  organizer needs.
- **Never resend an unknown outcome (at-most-once):** a restart during a send
  would silently lose a confirmation, which is worse for participants than a
  rare duplicate.
- **`SELECT … FOR UPDATE SKIP LOCKED` held during the send:** keeps a database
  transaction open across a slow network call; leases do not.
- **Retrying magic links by storing the token:** would keep a sign-in secret
  in plain form.

## Consequences

- Messages survive restarts and several backends; failures are bounded and
  visible.
- A message can be delivered twice after an unknown outcome. Templates must
  stay safe to read twice.
- Delays and limits are constants in code, not configuration. Revisit if the
  volume or the provider's rate limits require changing them, or if exact
  once delivery becomes a requirement.
- A failed message stays in K vyřízení until it is sent, and nothing sends a
  failed message again, so such tasks accumulate until a manual resend (a new
  decision) exists.
