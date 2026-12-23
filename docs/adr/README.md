# Architecture decision records

An architecture decision record (ADR) keeps one significant technical decision
with its context, the reasons for it and its consequences, so the team can see
why akc.io works the way it does before changing it. Records start with the
decisions made since this process was introduced; older decisions are recorded
only when they are still relevant and someone needs them written down.

GitHub issues remain the source of truth for product requirements. An ADR
records the technical choice made to deliver them and links those issues.

## When to write one

Write an ADR when a decision is hard to reverse or shapes work beyond a single
story, for example:

- the data model, persistence or consistency strategy (queues, locking,
  idempotency);
- a boundary between modules, apps or external systems, including
  authentication and permissions;
- a new shared service, framework or dependency;
- how code is built, reviewed, delivered or deployed.

Do not write one for implementation details of one feature, product
requirements (they belong in the issue), or rules already in `CLAUDE.md` or
`DESIGN.md`. If you are unsure, ask the tech lead.

## Propose, review and accept

1. Copy [`template.md`](template.md) to `NNNN-short-title.md`, using the next
   free number, fill it in and add its row to the [index](#index).
2. Open a PR with the ADR, either on its own before implementation or together
   with the first PR that applies it. Link the related issue in the PR as usual.
3. Discuss and revise the decision in the PR. An eligible reviewer approves
   the final text through GitHub's normal PR review.
4. Merge through the normal merge queue. The merged, approved PR accepts the
   ADR; GitHub records the reviewer, accepted text and merge date.

There is no separate acceptance command or status update. An open PR is a
proposal; approval alone does not put the decision into force. Close the PR
without merging to reject it. The normal [delivery rules](../delivery-workflow.md)
apply, including fresh approval after a new commit. See
[ADR-0013](0013-accept-adrs-by-pr-merge.md).

## Numbering and lifecycle

- Numbers are four digits, sequential and never reused. If two open PRs take the
  same number, the one that merges second renumbers.
- New ADRs have no `Proposed` or `Accepted` status field. Their PR records
  proposal and acceptance; the index lists records without duplicating status.
- Existing records keep their explicit status until migrated in a reviewed PR.
  For an open proposal using the old template, remove its `Proposed` status
  field before merging under this process. This does not automatically accept
  historical `Proposed` records already on `main`.
- `Superseded by ADR-NNNN` and `Deprecated` remain explicit status fields when
  a decision is replaced or no longer applies.

An accepted decision is not rewritten. To change it, write a new ADR that
references the old one and, in the same PR, update only the old ADR's status
line to link the replacement. For a partial replacement, name the affected
part; the rest of the old decision remains in force. Fixing typos and broken
links is fine through a normal reviewed PR.

## Links

Each ADR lists the issues and PRs it came from in its `Related` field. A PR that
applies or changes an accepted decision mentions the ADR in its description.

## Index

| ADR                                                           | Title                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| [0001](0001-feature-integration-branches.md)                  | Integrate FE/BE slices on integration branches          |
| [0002](0002-room-proposal-local-search.md)                    | Lay out room proposals by deterministic local search    |
| [0003](0003-pause-copilot-review.md)                          | Pause Copilot review during outages                     |
| [0004](0004-pause-copilot-review-for-integration-children.md) | Pause Copilot review for integration child PRs          |
| [0005](0005-native-github-delivery.md)                        | Deliver through native GitHub rules                     |
| [0006](0006-role-based-code-ownership.md)                     | Assign code ownership by team role                      |
| [0007](0007-codeowners-guide-review-routing.md)               | Use code ownership to guide reviewer routing            |
| [0008](0008-per-term-waitlist-order.md)                       | Order each term's waitlist by when it was added         |
| [0009](0009-author-based-review-routing.md)                   | Route review requests by PR author                      |
| [0010](0010-bank-movement-credited-once.md)                   | Credit a bank movement at most once in the organization |
| [0011](0011-public-request-rate-limits.md)                    | Limit public requests per IP and event in the database  |
| [0012](0012-one-merge-rule.md)                                | Merge to main by one ruleset without code owners        |
| [0013](0013-accept-adrs-by-pr-merge.md)                       | Accept ADRs by approving and merging their PR           |
| [0014](0014-restart-safe-email-sending.md)                    | Send e-mails from the database with leases and retries  |
| [0015](0015-organization-subscription-periods.md)             | Grant Premium from stored subscription periods          |
| [0016](0016-enforce-free-limits-in-the-write.md)              | Enforce the Free limits in the transaction of the write |
