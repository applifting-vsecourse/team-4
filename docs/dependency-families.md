# Dependency families

Some packages work only at compatible versions. If Dependabot moves one of them
alone, the existing checks can still pass while a tool breaks: separate updates
once took two Storybook addons to v11 while the core stayed on v10, the story
tests passed and `pnpm storybook` did not start. A **family** is a set of
packages that update together, in one Dependabot PR, and are checked together
in CI.

[`scripts/deps/families.mjs`](../scripts/deps/families.mjs) is the single list.
Tests keep it in step with `.github/dependabot.yml`, `ci.yml` and this page.

## Families

The checks are the CI steps that exercise the family through its normal entry
point. `pnpm deps:check` (CI step _Check dependency families_) additionally
compares the versions `pnpm-lock.yaml` resolves for the direct dependencies of
the root and both apps (catalog entries included, since they resolve there).
Transitive copies are not compared.

| Family     | Packages                                                 | Why they move together                                                                                      | Alignment                                            | CI checks                                                                                 |
| ---------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| storybook  | `storybook`, `@storybook/*`                              | Core, builder and addons share internal APIs; a version mix fails only at start-up.                         | same version                                         | `storybook:smoke` (starts Storybook through the `storybook` script), `test:stories`       |
| vitest     | `vitest`, `@vitest/*`                                    | Runner, browser mode and provider release in lockstep.                                                      | same version                                         | `frontend test:ci`, `frontend test:stories`                                               |
| nestjs     | `@nestjs/*`                                              | One major; Swagger, CLI and testing version their minors separately.                                        | same major                                           | `backend test`, `backend build`                                                           |
| prisma     | `prisma`, `@prisma/*`                                    | The CLI generates the client and adapter code.                                                              | same minor                                           | `backend prisma:generate`, `backend test:db` (migrations on a clean database)             |
| react      | `react`, `react-dom`, `@types/react`, `@types/react-dom` | react and react-dom must match at runtime; the types follow the major. Both apps use the `react19` catalog. | react, react-dom: same version; all four: same major | `frontend type-check`, `frontend build`, `backend test` (e-mail templates render with it) |
| playwright | `playwright`, `@playwright/*`                            | Runner and library drive the same browser build.                                                            | same version                                         | the E2E lane                                                                              |

Dependabot has one group per family (`<name>-family`) with no update-type
filter, so a patch, minor or major of any member opens one PR for the whole
family. Everything else falls into `minor-and-patch`, which lists every family
pattern under `exclude-patterns`: Dependabot ranks a group with `update-types`
above a patterns-only one, so without the exclusion the catch-all took
`@playwright/test` while `playwright` went to its family, and each PR failed on
the version mismatch. Majors outside a family stay separate PRs.

The exception is Prisma majors: `prisma` and `@prisma/*` majors are
ignored, because Prisma 8 drops client generation and needs a planned manual
upgrade. Remove the ignore rules with that upgrade.

## When a family update fails

1. Read which check failed. A `deps:check` failure means a member was left
   behind (the message lists the versions); the others are the family's own
   checks.
2. If the update only needs code or configuration changes, prepare a
   maintainer PR instead of editing the Dependabot branch (a person's push to
   it loses the automatic approval, see
   [Dependency updates](delivery-workflow.md#dependency-updates)):
   - branch from the latest `origin/main` as `chore/deps-<family>`;
   - bump every member of the family to the target versions in the manifests
     or the pnpm catalogs, and run `pnpm install`;
   - make the code and configuration changes the new version needs;
   - run the family's checks from the table plus `pnpm check-all`;
   - open a normal PR into `main`. Dependabot closes its own PR once `main`
     contains the versions.
3. If the new version is not usable yet, close the Dependabot PR with
   `@dependabot ignore this major version` (or `minor`) and note why in the
   issue tracking the upgrade.

## Adding a family

1. Add an entry to `scripts/deps/families.mjs`: `name`, `why`, `members`
   (packages, wildcards allowed, and the alignment rule) and `checks`.
2. Pick the checks: the commands that start or run the tool the way people
   do. Prefer a command CI already runs. If none exercises the integration
   (as with Storybook start-up), add a script and a CI step; a family whose
   check CI never runs fails `scripts/deps/families.test.mjs`.
3. Add a `<name>-family` group with the same patterns to
   `.github/dependabot.yml`, above `minor-and-patch`, without `update-types`,
   and add the patterns to the `exclude-patterns` of `minor-and-patch`.
4. Add a row to the table above.
5. Move versions shared by both apps into a pnpm catalog so they cannot drift.
6. Run `pnpm scripts:test` and `pnpm deps:check`.
