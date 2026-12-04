# ADR-0013: Accept ADRs by approving and merging their PR

- **Proposed:** 2026-12-04
- **Deciders:** PM (`darebakdavca`)
- **Related:** ADR-0012, ADR-0009

## Context

ADR-0012 requires an ADR to say `Accepted` before someone approves its final
text. The author also updates the index, then needs another approval if
anything changes. GitHub already records the approved text and merge date,
and there is no dedicated ADR check enforcing those manual status edits.

## Decision

An ADR is proposed while its PR is open and accepted when that PR is approved
and merged into `main` through the normal delivery process. The merged PR is
the acceptance record, including the reviewer, text and date. Approval without
merge does not accept a decision; closing without merge rejects it.

New records omit `Proposed` and `Accepted` status fields, and the index lists
records without a status column. Existing explicit statuses remain in force
until migrated through a reviewed PR; historical `Proposed` records already
on `main` are not automatically accepted. Open proposals can adopt this
process by removing their old `Proposed` field before merge.

Keep explicit `Superseded by ADR-NNNN` or `Deprecated` fields for retired
decisions. Replace an accepted decision with a new ADR, updating only the old
record's status to link the replacement and identify any partial replacement.

This supersedes only ADR-0012's ADR acceptance step. Its merge rules and
ADR-0009's review routing continue to apply. No workflow, bot or branch
protection change is needed.

## Alternatives considered

- **Keep status edits before approval:** duplicates GitHub's acceptance record
  and makes authors label a decision accepted before review.
- **Restore `/adr-accept` automation:** adds a separate review command and
  enforcement code for a decision already reviewed in the PR.
- **Update statuses automatically after merge:** adds follow-up writes and
  automation solely to duplicate the merge event.

## Consequences

- Authors and reviewers use one review and merge path for code and decisions.
- Acceptance is effective on merge, without a later documentation commit.
- Reviewers must assess the decision as part of the PR; GitHub enforces the
  normal merge gates, not the quality of the architectural decision.
- Readers use the introducing PR for acceptance evidence and explicit
  retirement fields for later replacements.
