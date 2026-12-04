# ADR-0009: Route review requests by PR author

- **Status:** Accepted 2026-12-04 in #PR_NUMBER
- **Proposed:** 2026-11-30
- **Deciders:** tech lead (`rmnskb`); PM (`darebakdavca`) for team workflow
- **Related:** #531, #499, #506, ADR-0005

## Context

The QA notifier used changed paths and `CODEOWNERS` to choose a reviewer for
Matej's PRs, while documentation-only PRs bypassed reviewer requests. GitHub
also added automatic review requests from `CODEOWNERS`. This produced a
different review path depending on the files in a PR and could request more
than one person. This revises the reviewer-routing approach in ADR-0005 while
keeping its merge rules unchanged, and replaces the proposals in ADR-0006 and
ADR-0007.

## Decision

Use one default reviewer selected only by the PR author:

- Request `darebakdavca` for PRs authored by `MatejKrones`.
- Request `MatejKrones` for PRs authored by other team members.
- Apply the same mapping to documentation-only PRs and every changed path.
- Treat GitHub's current review decision as authoritative. When the current PR
  already satisfies the approval rules, do not send another request. Repeated
  CI for the same commit does not duplicate a pending request.
- Remove `CODEOWNERS` so opening a PR or marking it ready cannot trigger
  additional path-based requests. The merge rules still require one approval
  of the latest commit from a user other than the author and last pusher; any
  user eligible under GitHub's rules can provide it.

The mapping is implemented by the QA notifier in
[`scripts/notify/qa.mjs`](../../scripts/notify/qa.mjs) and documented in the
[delivery workflow](../delivery-workflow.md).

## Alternatives considered

- **Continue routing Matej's PRs by changed area:** rejected because the same
  author can trigger different review requests, and GitHub's path-based
  requests can duplicate the notifier request.
- **Skip review requests for documentation-only PRs:** rejected because every
  PR follows the same review path and one approval is still required.

## Consequences

- Reviewer selection is predictable and independent of the diff.
- GitHub's ruleset remains the authority for whether an approval counts; the
  notifier does not maintain a separate reviewer eligibility list.
- Area ownership is no longer encoded in GitHub's review-request mechanism.
