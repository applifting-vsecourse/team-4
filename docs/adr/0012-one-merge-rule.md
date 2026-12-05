# ADR-0012: Merge to main by one ruleset without code owners

- **Status:** Accepted 2026-12-04 in #597; ADR acceptance superseded by [ADR-0013](0013-accept-adrs-by-pr-merge.md)
- **Proposed:** 2026-12-04
- **Deciders:** tech lead (`rmnskb`)
- **Related:** #544, #530, ADR-0005, ADR-0009

## Context

ADR-0005 moved delivery to native GitHub rules. Part of it no longer holds:
it requires a code owner's approval on owned paths, accepts ADRs by a code
owner's review and says Dependabot PRs need an owner's approval. ADR-0009
removed `CODEOWNERS`, and the `Protect main` ruleset has
`require_code_owner_review: false`. An accepted ADR is not rewritten, so the
documents described two merge rules at once.

The live settings, read on 2026-12-04, also had a second layer: a classic
branch protection of `main` with a pull-request bypass allowance for one
person. It had no effect, because rulesets and classic protection both apply
and the ruleset has no bypass, but it contradicted "no bypass". Every
teammate is a repository administrator, so anyone can technically change the
rules. The Dependabot workflow approves with a personal token, so each of its
approvals appears as that person's review.

## Decision

One rule decides whether a PR may reach `main`: the `Protect main` ruleset,
defined in `scripts/rules/rules.mjs` and installed by
`scripts/rules/install.mjs`. It requires:

- the `verify` check from GitHub Actions on the PR's current commit, and again
  in the merge queue on the merge result;
- one approving review of the latest push by someone other than its author
  and its last pusher; a new commit dismisses earlier approvals. Any user
  GitHub counts as eligible may approve; there is no code-owner gate;
- every review conversation resolved;
- merging through the merge queue with a merge commit; direct pushes, force
  pushes and deleting `main` are blocked.

The ruleset has no bypass actors. The installer deletes any classic branch
protection of `main` and fails if one remains, so no second layer or bypass
list exists.

Administrators can technically edit the ruleset. That ability is not a way to
deliver: the rules change only through a merged PR to `scripts/rules` and the
installer, never temporarily to get a PR merged. A gate passes only by its own
result: a re-run that passes counts; a check whose state someone set by hand,
a skipped required check, or a gate removed and restored does not.

An ADR is accepted by an approving review of its final text, which already
says `Accepted`, by any eligible user (the ADR README). ADR-0009 keeps the
review routing.

Dependabot PRs are approved by `dependency-merge.yml` with
`PROJECT_AUTOMATION_TOKEN`, a teammate's personal token, and only after
Dependabot's own push. This approval is automated: it satisfies the ruleset
but is not a human review, even though GitHub shows the token owner as the
reviewer. CI and the merge queue's full suite are what check a dependency
update.

The rules are documented in [the delivery workflow](../delivery-workflow.md).
This supersedes ADR-0005; the rest of its decision (one PR per issue, no
stacks or integration branches, advisory Copilot review, the QA notifier,
E2E selection) stays as it is.

## Alternatives considered

- **Restore a code-owner gate:** a second approval path the team removed in
  ADR-0009 for predictable reviews.
- **Keep the classic protection as a second layer:** two places to keep in
  sync, one of them with a bypass list the ruleset forbids.
- **Require a human approval of Dependabot PRs:** slower updates for little
  gain while CI and the merge queue test them; the docs say plainly what the
  automated approval is instead.
- **A dedicated bot identity for Dependabot approvals:** cleaner attribution,
  but a new account or app and secret to run; revisit if it misleads.

## Consequences

- The ADRs, CLAUDE.md and the delivery workflow describe one rule, the one
  GitHub enforces.
- An administrator could still change the rules without a PR; the team relies
  on this ADR and on the installer's read-back to notice drift.
- A Dependabot approval in the PR history is automation, not a review.
- Revisit if the team needs path-based approvals or a second approval.
