# akc.io backend

NestJS with strict TypeScript, Prisma/PostgreSQL, BetterAuth, Swagger and email adapters.

## Structure

- `src/modules`: feature modules (currently includes welcome and health endpoints).
- `src/core`: Prisma and email infrastructure.
- `src/shared`: auth and configuration.
- `src/scripts/seed`: an empty seed entry point for project-specific data.
- `prisma`: authentication schema and migrations for a fresh database.

Feature modules can contain controllers/DTOs, services, domain models and repositories. Keep request validation in DTOs and data access in repositories.

## Commands

Run from the repository root:

```sh
pnpm backend start:dev
pnpm backend build
pnpm backend test
pnpm backend test:db
pnpm backend prisma:migrations:run
pnpm backend prisma:studio
pnpm backend seed
pnpm backend email:dev
```

## Databases

| Command                                         | Database                                        |
| ----------------------------------------------- | ----------------------------------------------- |
| `pnpm dev`, `pnpm backend start:dev`, E2E specs | `DATABASE_URL` from `.env` (`akcio`)            |
| `pnpm backend test:db`                          | `akcio_test` beside it, or `TEST_DATABASE_URL`  |
| CI                                              | `akcio_ci` for both                             |

`test:db` creates its database when it is missing and applies the migrations before every run, so the `*.db-spec.ts` files never write into the database of the running dev server. Arguments go to Jest, for example a spec path.

See the [root README](../../README.md) for environment setup and deployment. Swagger is available at http://localhost:4050/api/docs.

BetterAuth is mounted at `/api/auth/*`. Its runtime and CLI configurations live under `src/shared/auth`; keep them aligned when changing auth behavior. Email templates live in `src/core/email/templates`; `email:dev` and `email:export` render their sample cases from `src/core/email/previews`, which never ship. The console adapter is the local default, with SMTP (for example Gmail) available through configuration.
