# Review, testing and merge

Work reaches `main` as one pull request per issue. GitHub enforces the rules
natively (one ruleset and the merge queue); there is no custom merge check.
The merge rule is in [ADR-0012](adr/0012-one-merge-rule.md), which supersedes
[ADR-0005](adr/0005-native-github-delivery.md), and reviewer routing is in
[ADR-0009](adr/0009-author-based-review-routing.md).

## The path of a change

1. Branch from the latest `main`, implement the issue and run the checks that
   fit the change (see [Local checks](#local-checks)).
2. Open a PR into `main` from the [template](../.github/pull_request_template.md)
   with `Closes #N` (or `Refs #N` for partial work). A draft is fine while
   work continues.
3. CI runs on every push. Comment `/review` for an optional
   [Copilot review](#copilot-review).
4. When CI passes on the current commit of a ready PR, the
   [QA notifier](#qa) requests the default reviewer and moves the issue to
   Ready for Testing.
5. Once the PR has its approval, click **Merge when ready**: the merge queue
   runs CI with the whole E2E suite on the merge result and merges it. The
   issue moves to Done.

Stacked PRs and feature integration branches are no longer used: an issue is
delivered by one PR. Split an issue that is too big into smaller issues.

## What a merge needs

| Rule                   | Detail                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| CI (`verify`)          | Passes on the PR's current commit, and again in the merge queue on the merge result.                                       |
| One approval           | From someone other than the PR's author and its last pusher, on the latest push. A new commit dismisses earlier approvals. |
| Resolved conversations | Every review thread is resolved.                                                                                           |
| Merge queue            | Merges go through the queue with a merge commit; direct pushes, force pushes and deleting `main` are blocked.              |

A rejected or dismissed review never counts. There is no code-owner approval:
any user GitHub counts as eligible may approve. `Protect main` has no bypass
actors, and there is no classic branch protection beside it (the installer
deletes one), so nobody can merge past these rules.

Every teammate is a repository administrator and can technically edit the
ruleset. That is not a way to deliver: the rules change only through a merged
PR to [`scripts/rules/rules.mjs`](../scripts/rules/rules.mjs) and the
installer, never temporarily to get a PR merged. A gate passes only by its own
result. A re-run of `verify` that passes counts; a check state set by hand, a
skipped required check or a rule removed and restored around a merge does
not.

## ADR acceptance

An ADR is proposed in its PR and accepted when that PR is approved and merged
into `main`. The PR records acceptance; no separate command or `Accepted`
status edit is needed. Use the normal review and merge rules above. See
[the ADR process](adr/README.md#propose-review-and-accept) and
[ADR-0013](adr/0013-accept-adrs-by-pr-merge.md).

## QA

QA approves the PR's current commit after testing it as described in
[Local QA](local-qa.md). Any user eligible under GitHub's rules may approve;
the approval counts whenever it satisfies the current ruleset, including
before the notifier asks.

The QA notifier ([`qa-notify.yml`](../.github/workflows/qa-notify.yml)) never
blocks anything. When CI passes on the current commit of an open, non-draft PR
into `main`, or such a PR is marked ready, it requests one reviewer and moves
linked issues to Ready for Testing. It asks `darebakdavca` when `MatejKrones`
authored the PR, and asks `MatejKrones` for PRs by other teammates. This
selection does not depend on changed files, including for documentation-only
PRs. GitHub's review decision is authoritative: if an approval already
satisfies the ruleset for the current PR, no request is sent. A repeated CI run
also does not duplicate an outstanding request or ask again after that
reviewer has already reviewed the same commit. Failed CI moves an issue in
Ready for Testing back to In Progress. A merge moves the issues the PR closes
(`Closes #N`) to Done; an issue it only refers to (`Refs #N`) stays where it is.
Issues a person moved past testing stay where they are.

## Copilot review

A comment that starts with `/review` alone on its first line, by anyone with
access to the repository, runs one Copilot review of the PR's current commit
([`review.yml`](../.github/workflows/review.yml)). It reads the diff, the PR
description, the linked issue and the review rules from `CLAUDE.md` and
`DESIGN.md` on `main`, and posts its findings as a comment: possible breakages
first, then notes. The review is advisory. It informs the human reviewer and
never blocks a merge; ask again after new commits if you want another one.
Copilot CLI runs without tool permissions, with the trusted checkout of `main`
and only its own token; the PR's code is never checked out or run.

## Local checks

Run what fits the change before you push, for example:

- `pnpm check` for frontend work, `pnpm backend test` for backend work,
  `pnpm backend test:db` for repositories and migrations, and
  `pnpm frontend test:stories <file>` for the stories you touched or that
  cover what you changed;
- `pnpm e2e:affected` for the E2E specs the change affects
  (`--list` shows the selection, `--all` runs everything,
  arguments after `--` go to Playwright).

`pnpm check-all` and `pnpm check-stories` remain available but are not required
before a commit, push or PR: CI runs every lane on every PR.

E2E specs run in parallel (four workers locally, override with
`E2E_WORKERS`) against the running dev servers and their database (`akcio`).
`pnpm backend test:db` uses its own `akcio_test` in the same PostgreSQL,
created and migrated on every run, so the two can run in any order.

## E2E selection in CI

On a PR, CI runs only the E2E specs the change affects
([`scripts/e2e/select.mjs`](../scripts/e2e/select.mjs)); the job summary lists
them and why. Every changed path is classified:

- documentation, stories, unit and database tests, fixtures and other
  workflows need no E2E;
- a changed spec runs itself;
- a product area (accommodation, events, landing, participant, payments,
  programme, registrations) runs the specs that exercise it, whether the change
  is in a frontend feature, a route or a backend module;
- shared frontend or backend code, authentication, the database schema and
  migrations, dependencies, build configuration, CI and the E2E infrastructure
  run the whole suite;
- a path no rule knows runs the whole suite, so an unknown impact is never
  skipped.

A new spec must list its areas in `SPEC_AREAS`; a unit test fails otherwise.
The merge queue, every push to `main` and a manual run of the CI workflow always
run the whole suite, split into four parallel shards.

## Dependency updates

Dependabot ([`.github/dependabot.yml`](../.github/dependabot.yml)) opens one
grouped `minor-and-patch` PR a week (Monday 06:00 Europe/Prague), one PR per
[dependency family](dependency-families.md) (packages that must stay
compatible, such as Storybook or Vitest; every update type), separate PRs for
other major updates (TypeScript and Prisma majors are ignored) and security updates as
soon as an advisory applies. Every Dependabot
PR gets the `dependencies` label and GitHub auto-merge
([`dependency-merge.yml`](../.github/workflows/dependency-merge.yml)): it merges
through the queue as soon as CI passes. The workflow approves the PR with
`PROJECT_AUTOMATION_TOKEN`, a teammate's personal token, so GitHub shows that
teammate as the reviewer. The approval is automated, not a review: nobody has
looked at the update, and CI with the merge queue's full suite is what checks
it. Only Dependabot's own pushes are approved this way; after a person pushes
to a Dependabot branch, it needs an ordinary approval.

## Releases and the stage

https://team-4.vsepractical.applifting.dev is the stage; there is no separate
production. Every push to `main` deploys it (`deploy.yml`) once CI has passed on
that commit, building exactly the commit CI verified. Also once CI passes,
`release.yml` publishes a GitHub Release. The release bumps the patch of the
highest `vX.Y.Z` tag, lists the issues the merged PR closes and links the Build
& Deploy workflow. To put any released version on the stage, run that workflow
with **Use workflow from → Tags → vX.Y.Z**. A manual run deploys only `main` or
a `v*` tag whose commit is already on `main` and has a passing `verify`, and
stops before building anything otherwise. A manual run uses the workflow file of
the ref it starts from, and the deploy secrets are repository-wide, so this
guard prevents mistakes but does not stop a branch with an edited `deploy.yml`.

The merge queue may merge several PRs together; the release of that merge is
named after the last of them, and its notes list everything since the previous
tag. To bump minor or major, publish the higher tag by hand; the next merge
continues from it. Redeploying an older version does not roll back database
migrations.

## Installing the rules

The rules live in [`scripts/rules/rules.mjs`](../scripts/rules/rules.mjs). After
a change to them is merged, a repository administrator runs from an up-to-date
`main`:

```sh
node scripts/rules/install.mjs          # shows what would change
node scripts/rules/install.mjs --apply  # applies it and reads it back
```

The installer refuses to run unless its code matches `origin/main`. It updates
`Protect main` (one approval of the latest push, resolved conversations,
the required `verify` check from GitHub Actions and the merge queue), deletes the
retired `Protect integration branches` ruleset and any classic branch
protection of `main`, and fails unless GitHub stored exactly the proposed rules
and no classic protection remains. It does not delete labels or branches.

Run `--apply` after a change to `scripts/rules/rules.mjs` reaches `main`.
Removing or changing reviewer-routing files does not require a ruleset update.
