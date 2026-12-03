import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// #561: the migration takes the health text out of every stored change and
// resolves the waiting requests that would set it. Runs the real migration
// in an isolated schema against the columns it reads.

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

afterAll(() => prisma.$disconnect());

const statements = readFileSync(
  join(
    process.cwd(),
    'prisma/migrations/20261202200000_s5_561_health_out_of_changes/migration.sql',
  ),
  'utf8',
)
  .replace(/^--.*$/gm, '')
  .split(';')
  .map((sql) => sql.trim())
  .filter(Boolean);

const NOTE = 'Astma, nosí inhalátor.';
const EVENT = randomUUID();
const MONEY = { dueMinor: 100, paidMinor: 0, balanceMinor: 100 };
const needs = (health: string, dietNote = '') => ({
  transportThere: 'shared',
  transportThereNote: '',
  transportBack: 'shared',
  transportBackNote: '',
  hasNoDietRestriction: false,
  diet: [],
  dietNote,
  health,
});
const summary = (
  original: ReturnType<typeof needs> | null,
  proposed: ReturnType<typeof needs> | null,
) => ({
  kinds: ['data'],
  values: [],
  answers: [],
  needs: original && proposed ? { original, proposed } : null,
  terms: [],
  original: MONEY,
  proposed: MONEY,
});
const proposal = (health: string | null, baseVersion: number) => ({
  moves: [],
  cancelledTermIds: [],
  ...(health === null ? {} : { needs: needs(health, 'Bez lepku.') }),
  baseVersion,
});

type ChangeRow = {
  registrationId: string;
  status: string;
  proposal: { baseVersion: number; needs?: Record<string, unknown> };
  summary: {
    health?: string | null;
    needs: { original: object; proposed: object } | null;
  };
};

it('keeps only how the note changed and saves a waiting note at once', async () => {
  const schema = `health_migration_${randomUUID().replace(/-/g, '')}`;
  const ids = {
    added: randomUUID(),
    cleared: randomUUID(),
    onlyDiet: randomUUID(),
    waiting: randomUUID(),
    stale: randomUUID(),
  };

  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
    await tx.$executeRawUnsafe(`
      CREATE TABLE registration (
        "id" uuid PRIMARY KEY, "eventId" uuid NOT NULL,
        "version" integer NOT NULL, "health" text NOT NULL
      )`);
    await tx.$executeRawUnsafe(`
      CREATE TABLE registration_change (
        "id" uuid PRIMARY KEY, "registrationId" uuid NOT NULL,
        "eventId" uuid NOT NULL, "status" text NOT NULL,
        "proposal" jsonb NOT NULL, "summary" jsonb NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(), "decidedAt" timestamptz
      )`);
    const registrations: [string, number, string][] = [
      [ids.added, 1, NOTE],
      [ids.cleared, 2, ''],
      [ids.onlyDiet, 1, NOTE],
      [ids.waiting, 3, ''],
      [ids.stale, 4, 'Novější text'],
    ];
    for (const [id, version, health] of registrations) {
      await tx.$executeRawUnsafe(
        `INSERT INTO registration VALUES ($1::uuid, $2::uuid, $3, $4)`,
        id,
        EVENT,
        version,
        health,
      );
    }
    const changes: [string, string, object, object][] = [
      // An applied change that added the note, with a diet change too.
      [
        ids.added,
        'applied',
        proposal(NOTE, 0),
        summary(needs('', ''), needs(NOTE, 'Bez lepku.')),
      ],
      // Added, then cleared: the note alone changed.
      [
        ids.cleared,
        'applied',
        proposal(NOTE, 0),
        summary(needs(''), needs(NOTE)),
      ],
      [
        ids.cleared,
        'applied',
        proposal('', 1),
        summary(needs(NOTE), needs('')),
      ],
      // No needs at all.
      [ids.onlyDiet, 'applied', proposal(null, 0), summary(null, null)],
      // A waiting request that would set the note, made on the current version.
      [
        ids.waiting,
        'pending',
        proposal(`  ${NOTE}  `, 3),
        summary(needs(''), needs(NOTE, 'Bez lepku.')),
      ],
      // A waiting request made on an older version: it can only be rejected.
      [
        ids.stale,
        'pending',
        proposal(NOTE, 2),
        summary(needs(''), needs(NOTE, 'Bez lepku.')),
      ],
    ];
    for (const [registrationId, status, stored, made] of changes) {
      await tx.$executeRawUnsafe(
        `INSERT INTO registration_change ("id", "registrationId", "eventId", "status", "proposal", "summary", "createdAt")
         VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3, $4::jsonb, $5::jsonb, clock_timestamp())`,
        registrationId,
        EVENT,
        status,
        JSON.stringify(stored),
        JSON.stringify(made),
      );
    }

    for (const statement of statements) await tx.$executeRawUnsafe(statement);

    const rows = await tx.$queryRawUnsafe<ChangeRow[]>(
      `SELECT "registrationId", "status", "proposal", "summary"
       FROM registration_change ORDER BY "createdAt", "id"`,
    );
    const of = (id: string) => rows.filter((row) => row.registrationId === id);
    const stored = await tx.$queryRawUnsafe<
      { id: string; version: number; health: string }[]
    >(`SELECT "id", "version", "health" FROM registration`);
    const registration = (id: string) => stored.find((row) => row.id === id);

    // No text is left in any change.
    expect(JSON.stringify(rows)).not.toContain('inhalátor');
    expect(of(ids.added)[0]!.summary).toMatchObject({
      health: 'added',
      needs: {
        original: { dietNote: '' },
        proposed: { dietNote: 'Bez lepku.' },
      },
    });
    expect(of(ids.added)[0]!.summary.needs!.original).not.toHaveProperty(
      'health',
    );
    expect(of(ids.added)[0]!.proposal.needs).not.toHaveProperty('health');
    // A change of the note alone keeps no needs change.
    expect(of(ids.cleared).map((row) => row.summary)).toEqual([
      expect.objectContaining({ health: 'added', needs: null }),
      expect.objectContaining({ health: 'cleared', needs: null }),
    ]);
    expect(of(ids.onlyDiet)[0]!.summary.health).toBeNull();

    // The waiting note is saved now and recorded on its own; the request
    // moves on to the new version and keeps only the diet.
    expect(registration(ids.waiting)).toMatchObject({
      version: 4,
      health: NOTE,
    });
    const request = of(ids.waiting).find((row) => row.status === 'pending');
    const saved = of(ids.waiting).find((row) => row.status === 'applied');
    expect(request).toMatchObject({
      status: 'pending',
      proposal: { baseVersion: 4, needs: { dietNote: 'Bez lepku.' } },
      summary: { health: null },
    });
    expect(saved).toMatchObject({
      status: 'applied',
      summary: { health: 'added', needs: null, kinds: ['data'] },
    });

    // A stale request only loses the text; the newer note stays.
    expect(registration(ids.stale)).toMatchObject({
      version: 4,
      health: 'Novější text',
    });
    expect(of(ids.stale)).toHaveLength(1);
    expect(of(ids.stale)[0]!.proposal.baseVersion).toBe(2);

    // Rolls the isolated schema back with the test transaction.
    await tx.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  });
});
