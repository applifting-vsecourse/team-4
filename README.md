# akc.io

Event management platform developed by **Team 4 for VŠE 4IT580**. Organizers prepare events, collect registrations and track payments; participants register from a phone and access their registrations through an email magic link.

**[Open the deployed application](https://team-4.vsepractical.applifting.dev)** · **[Product backlog](https://github.com/applifting-vsecourse/team-4/issues)** · **[Pull requests and reviews](https://github.com/applifting-vsecourse/team-4/pulls?q=is%3Apr)** · **[CI runs](https://github.com/applifting-vsecourse/team-4/actions/workflows/ci.yml)**

## What to evaluate

The implemented core journey covers organizer sign-up, organization and event creation, dates with prices and capacities, room setup, opening registration, participant registration, payment instructions, manual payment recording and participant self-service. The [guided Sprint Review demo](docs/sprint-review-2.md) connects this journey to its user stories and shows the organizer on desktop and participant on mobile.

The wider backlog also includes accommodation allocation, waiting lists, bank imports and cancellation workflows. These are planned scope, not a claim that every feature is complete. **GitHub issues and their acceptance criteria are the source of truth** for scope and delivery status.

## Engineering and delivery

| Practice                       | How it works / evidence                                                                                                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Traceable delivery**         | One PR per issue links its user story with `Closes #N`. Once CI passes, automation asks Matej to review PRs from other teammates and asks David to review Matej's PRs. Any approval accepted by GitHub's rules satisfies the review requirement, and a merge moves the issue to Done. |
| **Code review**                | Every PR needs one approval of its latest commit from someone other than its author and last pusher. The default reviewer depends only on the PR author; GitHub accepts approvals from any eligible user. An advisory Copilot review runs on request with `/review`.                  |
| **Human acceptance testing**   | A teammate tests the exact PR commit and approves it. New commits dismiss earlier approvals, so an approval of an older version cannot accept changed code.                                                                                                                           |
| **Native merge gates**         | GitHub enforces the rules itself: one eligible review, CI and resolved conversations, followed by a merge queue that runs CI, including the whole end-to-end suite, on the merge result before it reaches `main`.                                                                     |
| **Automated verification**     | CI runs lint, formatting, type checks, unit tests, builds, migrations against a clean PostgreSQL database, database constraint tests and Playwright end-to-end tests: on a PR the specs the change affects, in the merge queue all of them in parallel shards.                        |
| **Deployment and releases**    | Pushes to `main` build Docker images and deploy the course stage through Coolify. Successful CI on `main` triggers a versioned GitHub Release with linked delivered issues.                                                                                                           |
| **Shared UI and architecture** | A documented design system, semantic tokens and reusable shadcn/ui controls support consistent responsive screens. Backend modules separate HTTP, business rules and persistence; frontend features separate API schemas, queries and components.                                     |

See [review, QA and merge policy](docs/delivery-workflow.md), [local PR testing](docs/local-qa.md) and [release history](https://github.com/applifting-vsecourse/team-4/releases) for details and evidence. Workflow definitions live in [.github/workflows](.github/workflows).

## Technology

| Area     | Stack                                                                           |
| -------- | ------------------------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, TanStack Router/Query, Tailwind CSS, shadcn/ui, Zod |
| Backend  | NestJS, Prisma, PostgreSQL, BetterAuth, Swagger, React Email                    |
| Testing  | Jest, Vitest, Playwright, database integration tests                            |
| Delivery | pnpm monorepo, GitHub Actions, Docker, Coolify                                  |

```text
apps/backend/   API modules, database schema/migrations and email templates
apps/frontend/ Routes, feature components, shared UI and end-to-end tests
scripts/       Review gates, QA preparation, releases and local setup
docs/          Architecture, navigation, delivery policy and demo guides
```

Architecture: [data model](docs/architecture/data-model.md) · [design system](DESIGN.md) · [backend guide](apps/backend/README.md) · [frontend guide](apps/frontend/README.md).

## Run locally

Prerequisites: **Node.js 24**, **pnpm 10.15.0** and **Docker with Compose** running.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` creates missing environment files, starts PostgreSQL, applies migrations, runs the seed entry point and starts both apps. Existing environment files are preserved. See the [backend](apps/backend/.env.example) and [frontend](apps/frontend/.env.example) environment examples for configuration. The default console mailer prints emails, including access links, in the backend output.

| Service                   | Local address                  |
| ------------------------- | ------------------------------ |
| Application               | http://localhost:3050          |
| API                       | http://localhost:4050/api      |
| Swagger API documentation | http://localhost:4050/api/docs |

Stop servers with `Ctrl+C`; stop the database with `pnpm dev:down`.

To add the Sprint Review 5 demo (3 organizations, 4 events, 43 registrations and
12 photos) to an existing local database, run `pnpm demo:seed:s5`. It preserves
other data and rehearsal edits. See the [seed guide](apps/backend/prisma/demo/sprint5/README.md#lokální-dev-databáze)
for login details and prerequisites.

To restore the Sprint 5 demo after a rehearsal, run `pnpm demo:reset:s5`.
It replaces the four demo events and their data/photos, while preserving
accounts, sessions, profiles and every other event. For the shared stage,
use the generated `reset.sql` as described in the same guide.

## Screen previews

Storybook shows the design system, shared components and selected screens with fixture data, without the backend: `pnpm storybook`, then open http://localhost:6006. What gets a story is described in [CLAUDE.md](CLAUDE.md#storybook).

## Verify and demonstrate

```sh
pnpm check-all                  # Local checks: scripts, lint, types, unit tests, builds, formatting
pnpm e2e:affected               # End-to-end specs the current change affects
pnpm frontend test:e2e          # Playwright end-to-end tests
```

CI additionally applies migrations to a clean database and runs database constraint tests. The `pnpm frontend demo` walkthrough is for the money path and creates persistent application data.

The [course deployment](https://team-4.vsepractical.applifting.dev) is a shared staging environment. Deployment configuration and version redeployment instructions are documented in the [delivery workflow](docs/delivery-workflow.md#releases-and-the-stage).

## License

[MIT](LICENSE.txt).
