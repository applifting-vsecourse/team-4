import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PrismaService } from '@/core/prisma/prisma.service';
import { BetterAuth } from '@/shared/auth/providers/better-auth.provider';
import { NestFactory } from '@nestjs/core';
import { SeedModule } from './seed.module';
import { localSprint5Target } from './sprint5-target';

const EMAIL = 'team4vse@seznam.cz';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--reset') || args.length > 1) {
    throw new Error('Usage: pnpm demo:seed:s5 or pnpm demo:reset:s5');
  }
  const reset = args.includes('--reset');
  const target = localSprint5Target(process.env);
  const directory = await mkdtemp(join(tmpdir(), 'akcio-sprint5-'));
  try {
    // Generate before any writes: Python and all 12 photos must be available.
    execFileSync(
      'python3',
      [
        resolve('prisma/demo/sprint5/generate.py'),
        directory,
        '--local-database',
        target.database,
        '--local-user',
        target.user,
      ],
      { stdio: 'pipe' },
    );
    const createSql = await readFile(join(directory, 'create.sql'), 'utf8');
    const photosSql = await readFile(join(directory, 'photos.sql'), 'utf8');
    const resetSql = reset
      ? await readFile(join(directory, 'reset.sql'), 'utf8')
      : null;
    // Same console-only mailer as the existing development seed, never SMTP.
    const app = await NestFactory.createApplicationContext(SeedModule, {
      logger: ['error'],
      abortOnError: false,
    });
    try {
      const prisma = app.get(PrismaService);
      const [identity] = await prisma.$queryRaw<
        { database: string; user: string }[]
      >`SELECT current_database() AS database, current_user AS "user"`;
      if (
        identity.database !== target.database ||
        identity.user !== target.user
      ) {
        throw new Error(
          'Connected database or role differs from the local URL.',
        );
      }
      const migrations = (
        await readdir(resolve('prisma/migrations'), {
          withFileTypes: true,
        })
      )
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
      const applied = await prisma.$queryRaw<
        {
          migration_name: string;
          finished_at: Date | null;
          rolled_back_at: Date | null;
        }[]
      >`SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations`.catch(
        () => {
          throw new Error(
            'Migration history unavailable. Run pnpm backend migrate first.',
          );
        },
      );
      if (
        migrations.some(
          (name) =>
            !applied.some(
              (row) =>
                row.migration_name === name &&
                row.finished_at &&
                !row.rolled_back_at,
            ),
        ) ||
        applied.some((row) => !row.finished_at && !row.rolled_back_at)
      ) {
        throw new Error('Apply current migrations first: pnpm backend migrate');
      }
      const existing = await prisma.user.findFirst({
        where: { email: { equals: EMAIL, mode: 'insensitive' } },
      });
      if (existing) {
        const credential = await prisma.account.findFirst({
          where: {
            userId: existing.id,
            providerId: 'credential',
            password: { not: null },
          },
        });
        if (!credential) {
          throw new Error(
            'Existing organizer has no password login. Set it through normal auth first.',
          );
        }
      } else {
        const auth = app.get<BetterAuth>('BetterAuth');
        await auth.api.signUpEmail({
          body: {
            name: 'Marek Pořadatel',
            email: EMAIL,
            password: process.env.SEED_PASSWORD || 'akcio-demo-heslo',
          },
        });
      }
      // Photos and data commit together; a collision leaves the fixture untouched.
      await prisma.$transaction(
        async (tx) => {
          if (resetSql) {
            await tx.$executeRawUnsafe(resetSql);
          } else {
            await tx.$executeRawUnsafe(createSql);
            await tx.$executeRawUnsafe(photosSql);
          }
        },
        { timeout: 60000 },
      );
      console.log(
        reset
          ? 'Sprint 5 reset: fixture data and photos restored; accounts and other events preserved.'
          : 'Sprint 5 data and photos ready. Existing fixture edits were preserved.',
      );
      console.log('Organizer: team4vse@seznam.cz');
      console.log(
        existing
          ? 'Existing organizer password preserved.'
          : process.env.SEED_PASSWORD
            ? 'New local organizer uses SEED_PASSWORD.'
            : 'New local organizer password: akcio-demo-heslo',
      );
      console.log('Open http://localhost:3050/e/s5-lipa-tabor');
    } finally {
      await app.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

void main().catch((error: unknown) => {
  console.error(
    'Local Sprint 5 seed failed. Fixture data and photos were not committed.',
  );
  console.error(
    error instanceof Error ? error.message.slice(-1200) : 'Unknown error',
  );
  process.exitCode = 1;
});
