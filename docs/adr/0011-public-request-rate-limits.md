# ADR-0011: Limit public requests per IP and event in the database

- **Status:** Proposed
- **Proposed:** 2026-12-04
- **Deciders:** tech lead (`rmnskb`)
- **Related:** #559, #533

## Context

Three endpoints work without signing in and write or send something on
every call: a public registration (saves a registration and a participant
account, e-mails a confirmation), a magic link request (e-mails a link to an
account with registrations) and a payment through a QR payment link (saves a
payment). Only magic links had a limit, 3 per account in 15 minutes, which
does nothing against one client asking for many e-mails. A script could
create registrations and send e-mails without end.

The backend runs behind Coolify's Traefik proxy, so the connection's address
is the proxy's, not the client's. More than one backend instance must not
multiply what a client may send. People also share networks: a family, a
scout troop or a school on one Wi-Fi registers several children from one IP.

## Decision

- **What is limited**, each as at most N accepted requests in any window:
  - registration: per IP and event, per IP across events, and per event from
    all IPs together;
  - magic link: per IP, besides the unchanged 3 per account in 15 minutes;
  - QR payment: per IP.
- **Defaults:** registration 10/15 min per IP and event, 30/60 min per IP,
  300/10 min per event; magic link 10/15 min per IP; QR payment 20/15 min per
  IP. Every limit and window is set by an environment variable
  (`RATE_LIMIT_*`, format `count/window` with s, m or h, at most 24 h).
- **Shared counting:** each accepted request stores a row per limit in
  `rate_limit_hit`. A check runs in one transaction with
  `pg_advisory_xact_lock` on each of its keys, in one order, so every
  instance sees the same counts and none adds to them concurrently. The
  request is accepted only if all its limits have room; a refused request
  counts towards none, so a client refused for its own IP can't use up the
  event's limit for everyone. Keys hold an HMAC of the IP, never the IP.
- **Before any write:** registration and QR payment check the limit after
  looking up a repeat of a saved submission (same `submissionKey`), which is
  answered as before and never counted, and before anything is saved or
  sent. Magic links check the IP before the e-mail is looked at.
- **Refusal:** 429 `too_many_requests` with `Retry-After` and a message that
  says nothing about accounts or registrations: „Příliš mnoho požadavků.
  Zkuste to prosím později.“
- **Client IP:** Express `trust proxy` is set to `TRUST_PROXY_HOPS`, default 0. Production sets 1 for Traefik; the backend warns at start-up when limits
  are on and it is 0.
- **On or off:** on by default outside development and tests (any other
  `NODE_ENV` counts as production); `RATE_LIMIT_ENABLED` overrides it. Local
  development and the E2E suite would otherwise hit the limits from one IP.

## Alternatives considered

- **`@nestjs/throttler` with its in-memory store:** each instance would count
  on its own and multiply the limit; a shared store would need Redis.
- **Redis:** a new service to run and back up for a few rows a minute.
- **A fixed or sliding-counter window in one row per key:** cheaper, but lets
  up to twice the limit through at a window's edge or keeps a client waiting
  up to two windows; the same "at most N in any window" as the magic links is
  easier to explain.
- **Counting refused requests too:** keeps an abusive client blocked longer,
  but lets a single client fill the event's limit with refused requests.
- **No limit per event:** no shared ceiling that real families can hit when a
  popular event opens, but no cap on a flood spread over many IPs.

## Consequences

- One client can no longer create registrations, payments or e-mails without
  end, and instances share the limits.
- Up to 30 registrations an hour, 10 to one event in 15 minutes, fit a family
  or a troop on one network; a larger group on one IP has to wait or the
  operator raises the limit.
- The per-event limit can refuse real families during a flood or a very busy
  opening; it is the price of capping a flood from many IPs.
- A wrong `TRUST_PROXY_HOPS` either puts every client behind one limit (too
  low) or lets clients pick their IP (too high). It is part of the deployment
  checklist.
- Revisit when traffic needs Redis anyway, or when the per-event ceiling
  refuses real registrations.
