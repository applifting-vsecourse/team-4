import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Event, Prisma, PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const EMAIL = 'team4vse@seznam.cz';
const ROLLBACK = new Error('Roll back the isolated reset fixture');
type Tx = Prisma.TransactionClient;
type Manifest = {
  organizations: { id: string }[];
  events: { id: string; organizationId: string }[];
  terms: { id: string; key: string }[];
  registrations: { id: string; event: string; person: number }[];
  photos: { id: string; eventId: string }[];
};
let resetSql: string;
let stageSql: string;
let manifest: Manifest;
let directory: string;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'sprint5-reset-test-'));
  const [target] = await prisma.$queryRaw<{ database: string; user: string }[]>`
    SELECT current_database() AS database, current_user AS "user"`;
  execFileSync('python3', [
    resolve('prisma/demo/sprint5/generate.py'),
    directory,
    '--local-database',
    target.database,
    '--local-user',
    target.user,
  ]);
  resetSql = await readFile(join(directory, 'reset.sql'), 'utf8');
  manifest = JSON.parse(
    await readFile(join(directory, 'manifest.json'), 'utf8'),
  );
  execFileSync('python3', [
    resolve('prisma/demo/sprint5/generate.py'),
    join(directory, 'stage'),
  ]);
  stageSql = await readFile(join(directory, 'stage/reset.sql'), 'utf8');
});

afterAll(async () => {
  await prisma.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

const camp = (): Manifest['events'][number] => manifest.events[0];
const term = (): string => manifest.terms.find((row) => row.key === 'c1')!.id;
const adam = (): string =>
  manifest.registrations.find((r) => r.event === 'camp' && r.person === 1)!.id;

// Every test rolls back even its initial fixture, including transactional DDL.
// The shared test DB never retains a fixed-email account or demo event from here.
async function withFixture(
  test: (tx: Tx, owner: string) => Promise<void>,
): Promise<void> {
  try {
    await prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const owner = await tx.user.upsert({
          where: { email: EMAIL },
          update: {},
          create: {
            id: randomUUID(),
            email: EMAIL,
            name: 'Reset test organizer',
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
          },
        });
        await tx.account.create({
          data: {
            id: randomUUID(),
            accountId: owner.id,
            userId: owner.id,
            providerId: 'credential',
            password: 'synthetic-test-hash',
            createdAt: now,
            updatedAt: now,
          },
        });
        await tx.$executeRawUnsafe(resetSql);
        await test(tx, owner.id);
        throw ROLLBACK;
      },
      { timeout: 60000 },
    );
  } catch (error) {
    if (error !== ROLLBACK) throw error;
  }
}

async function assertRefused(
  tx: Tx,
  sql: string,
  reason: RegExp,
): Promise<void> {
  await tx.$executeRawUnsafe('SAVEPOINT expected_reset_failure');
  await expect(tx.$executeRawUnsafe(sql)).rejects.toThrow(reason);
  await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT expected_reset_failure');
  await tx.$executeRawUnsafe('RELEASE SAVEPOINT expected_reset_failure');
}

async function otherEvent(tx: Tx): Promise<Event> {
  // Even an extra event owned by the demo organizer inside a demo organization
  // is outside the four event IDs. Owner-wide and organization-wide deletes fail.
  return tx.event.create({
    data: {
      organizationId: camp().organizationId,
      publicId: `x${randomUUID().replace(/-/g, '').slice(0, 15)}`,
      name: 'Keep this event',
      description: 'Unrelated to the Sprint 5 fixture',
      location: 'Prague',
      status: 'draft',
    },
  });
}

async function assertBaseline(tx: Tx): Promise<void> {
  const eventIds = manifest.events.map((row) => row.id);
  expect(await tx.event.count({ where: { id: { in: eventIds } } })).toBe(4);
  expect(
    await tx.registration.count({ where: { eventId: { in: eventIds } } }),
  ).toBe(43);
  expect(
    await tx.eventPhoto.count({ where: { eventId: { in: eventIds } } }),
  ).toBe(12);
  const registration = await tx.registration.findUniqueOrThrow({
    where: { id: adam() },
    include: { payments: true, terms: true },
  });
  expect(registration.firstName).toBe('Adam');
  expect(registration.phone).toBe('+420601000001');
  expect(registration.payments.map((row) => row.amountMinor)).toEqual([200000]);
  expect(registration.terms.map((row) => row.status).sort()).toEqual([
    'confirmed',
    'waitlisted',
  ]);
  const guards = await tx.$queryRaw<{ tgenabled: string }[]>`
    SELECT tgenabled::text FROM pg_trigger
    WHERE NOT tgisinternal AND tgname LIKE 'accommodation%immutable'`;
  expect(guards).toHaveLength(5);
  expect(guards.every((row) => row.tgenabled === 'O')).toBe(true);
}

it('resets rehearsal edits, imports, added registrations and immutable history repeatedly while preserving accounts and unrelated data', async () => {
  await withFixture(async (tx, owner) => {
    const outside = await otherEvent(tx);
    const account = await tx.participantAccount.update({
      where: { email: EMAIL },
      data: { firstName: 'Keep my profile' },
    });
    const session = await tx.participantSession.create({
      data: {
        participantAccountId: account.id,
        tokenHash: randomUUID().replace(/-/g, '').repeat(2),
        expiresAt: new Date('2028-01-01'),
      },
    });
    const credentials = await tx.account.findMany({ where: { userId: owner } });
    const organizerSession = await tx.session.create({
      data: {
        id: randomUUID(),
        userId: owner,
        token: randomUUID(),
        expiresAt: new Date('2028-01-01'),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    const untouchedState = await tx.participantNotificationState.create({
      data: { participantAccountId: account.id, sourceId: randomUUID() },
    });
    await tx.event.update({
      where: { id: camp().id },
      data: { name: 'Rehearsal' },
    });
    await tx.registration.update({
      where: { id: adam() },
      data: { phone: '+420777123456', transportThere: 'own', health: '' },
    });
    const movement = await tx.bankTransaction.create({
      data: {
        eventId: camp().id,
        organizationId: camp().organizationId,
        bankTransactionId: randomUUID(),
        sourceAccount: '123/2010',
        bookedOn: new Date('2026-12-05'),
        amountMinor: 250000,
        importedById: owner,
      },
    });
    const payment = await tx.payment.create({
      data: {
        organizationId: camp().organizationId,
        registrationId: adam(),
        submissionKey: randomUUID(),
        source: 'bank_transfer',
        bankTransactionId: movement.id,
        amountMinor: 250000,
        receivedOn: new Date('2026-12-05'),
      },
    });
    await tx.bankMovementCredit.create({
      data: {
        organizationId: camp().organizationId,
        sourceAccount: movement.sourceAccount,
        bankTransactionId: movement.bankTransactionId,
        paymentId: payment.id,
      },
    });
    await tx.bankMovementConflict.create({
      data: {
        paymentId: (
          await tx.payment.findFirstOrThrow({
            where: { registrationId: adam(), source: 'organizer' },
          })
        ).id,
        creditPaymentId: payment.id,
      },
    });
    await tx.participantNotificationState.create({
      data: { participantAccountId: account.id, sourceId: payment.id },
    });
    await tx.emailDelivery.create({
      data: {
        registrationId: adam(),
        type: 'participant_update',
        recipientEmail: EMAIL,
        status: 'accepted',
      },
    });
    const rehearsalAccount = await tx.participantAccount.create({
      data: { email: `${randomUUID()}@example.com` },
    });
    const added = await tx.registration.create({
      data: {
        eventId: camp().id,
        organizationId: camp().organizationId,
        participantAccountId: rehearsalAccount.id,
        email: rehearsalAccount.email,
        firstName: 'Added',
        lastName: 'During rehearsal',
        phone: '+420600000000',
        submissionKey: randomUUID(),
        payloadHash: 'a'.repeat(64),
      },
    });
    const run = await tx.accommodationRun.create({
      data: {
        eventId: camp().id,
        termId: term(),
        status: 'solved',
        solverVersion: 'reset-test',
        input: {},
        result: {},
        inputVersion: 0,
        startedAt: new Date(),
        finishedAt: new Date(),
      },
    });
    const proposal = await tx.accommodationRoomProposal.create({
      data: {
        eventId: camp().id,
        termId: term(),
        status: 'solved',
        solverVersion: 'reset-test',
        input: {},
        result: {},
        layoutVersion: 0,
        startedAt: new Date(),
        finishedAt: new Date(),
      },
    });
    await tx.roomProposalApplication.create({
      data: {
        eventId: camp().id,
        termId: term(),
        proposalId: proposal.id,
        submissionKey: randomUUID(),
        actorId: owner,
        added: 0,
        moved: 0,
        removed: 0,
        layoutVersion: 1,
      },
    });
    await tx.accommodationDecision.create({
      data: {
        eventId: camp().id,
        termId: term(),
        registrationId: adam(),
        batchId: randomUUID(),
        submissionKey: randomUUID(),
        kind: 'individual',
        actorId: owner,
        fromStatus: 'pending',
        toStatus: 'confirmed',
      },
    });
    await tx.accommodationIntervention.create({
      data: {
        eventId: camp().id,
        registrationId: adam(),
        kind: 'position',
        termId: term(),
        actorId: owner,
        reason: 'Demo rehearsal',
        before: {},
        after: {},
      },
    });
    await tx.eventPhoto.deleteMany({ where: { eventId: camp().id } });

    await tx.$executeRawUnsafe(resetSql);
    await assertBaseline(tx);
    await tx.$executeRawUnsafe(resetSql);
    await assertBaseline(tx);
    expect(await tx.event.findUnique({ where: { id: outside.id } })).toEqual(
      outside,
    );
    expect(await tx.account.findMany({ where: { userId: owner } })).toEqual(
      credentials,
    );
    expect(
      await tx.session.findUnique({ where: { id: organizerSession.id } }),
    ).toEqual(organizerSession);
    expect(
      await tx.participantAccount.findUnique({ where: { id: account.id } }),
    ).toEqual(account);
    expect(
      await tx.participantSession.findUnique({ where: { id: session.id } }),
    ).toEqual(session);
    expect(
      await tx.participantNotificationState.findMany({
        where: { participantAccountId: account.id },
      }),
    ).toEqual([untouchedState]);
    expect(
      await tx.registration.findUnique({ where: { id: added.id } }),
    ).toBeNull();
    expect(
      await tx.participantAccount.findUnique({
        where: { id: rehearsalAccount.id },
      }),
    ).toEqual(rehearsalAccount);
    expect(
      await tx.accommodationRun.findUnique({ where: { id: run.id } }),
    ).toBeNull();
    expect(
      await tx.bankMovementCredit.count({ where: { paymentId: payment.id } }),
    ).toBe(0);
    expect(
      await tx.emailDelivery.count({ where: { registrationId: adam() } }),
    ).toBe(0);
  });
}, 60000);

it('refuses to delete a banking conflict involving a payment outside the demo', async () => {
  await withFixture(async (tx, owner) => {
    const outside = await otherEvent(tx);
    const account = await tx.participantAccount.findUniqueOrThrow({
      where: { email: EMAIL },
    });
    const registration = await tx.registration.create({
      data: {
        eventId: outside.id,
        organizationId: outside.organizationId,
        participantAccountId: account.id,
        email: EMAIL,
        firstName: 'Keep',
        lastName: 'Outside participant',
        phone: '+420600000000',
        submissionKey: randomUUID(),
        payloadHash: 'b'.repeat(64),
      },
    });
    const payment = await tx.payment.create({
      data: {
        registrationId: registration.id,
        organizationId: outside.organizationId,
        submissionKey: randomUUID(),
        amountMinor: 10000,
        receivedOn: new Date('2026-12-05'),
        recordedById: owner,
      },
    });
    const demoPayment = await tx.payment.findFirstOrThrow({
      where: { registrationId: adam() },
    });
    const conflict = await tx.bankMovementConflict.create({
      data: { paymentId: payment.id, creditPaymentId: demoPayment.id },
    });
    await assertRefused(tx, resetSql, /banking data references another event/);
    expect(await tx.payment.findUnique({ where: { id: payment.id } })).toEqual(
      payment,
    );
    expect(
      await tx.bankMovementConflict.findUnique({
        where: { paymentId: payment.id },
      }),
    ).toEqual(conflict);
    await assertBaseline(tx);
  });
}, 60000);

it('rolls back data and trigger changes when restoring photos fails', async () => {
  await withFixture(async (tx) => {
    const outside = await otherEvent(tx);
    const photo = manifest.photos[0];
    await tx.eventPhoto.update({
      where: { id: photo.id },
      data: { eventId: outside.id },
    });
    await tx.registration.update({
      where: { id: adam() },
      data: { phone: '+420777123456' },
    });
    await assertRefused(tx, resetSql, /duplicate key|Unique constraint/i);
    expect(
      (await tx.registration.findUniqueOrThrow({ where: { id: adam() } }))
        .phone,
    ).toBe('+420777123456');
    expect(
      (await tx.eventPhoto.findUniqueOrThrow({ where: { id: photo.id } }))
        .eventId,
    ).toBe(outside.id);
    expect(await tx.registration.count({ where: { eventId: camp().id } })).toBe(
      26,
    );
    const guards = await tx.$queryRaw<{ enabled: boolean }[]>`
      SELECT bool_and(tgenabled='O') AS enabled FROM pg_trigger
      WHERE NOT tgisinternal AND tgname LIKE 'accommodation%immutable'`;
    expect(guards[0].enabled).toBe(true);
  });
}, 60000);

it('refuses stage SQL on the local test database and refuses changed ownership', async () => {
  await withFixture(async (tx) => {
    await assertRefused(tx, stageSql, /Wrong database or role/);
    const now = new Date();
    const otherOwner = await tx.user.create({
      data: {
        id: randomUUID(),
        name: 'Other owner',
        email: `${randomUUID()}@example.com`,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      },
    });
    await tx.organization.update({
      where: { id: camp().organizationId },
      data: { ownerId: otherOwner.id },
    });
    await assertRefused(tx, resetSql, /ownership or event identity mismatch/);
    expect(await tx.registration.count({ where: { eventId: camp().id } })).toBe(
      26,
    );
  });
}, 60000);

it('refuses a reset while a demo solver or email is in flight', async () => {
  await withFixture(async (tx) => {
    await tx.accommodationTermState.create({
      data: {
        eventId: camp().id,
        termId: term(),
        runningRunId: randomUUID(),
        runningVersion: 0,
        runningSince: new Date(),
      },
    });
    await assertRefused(tx, resetSql, /work is running/);
    await tx.accommodationTermState.delete({ where: { termId: term() } });
    await tx.emailDelivery.create({
      data: {
        registrationId: adam(),
        type: 'participant_update',
        recipientEmail: EMAIL,
        status: 'sending',
      },
    });
    await assertRefused(tx, resetSql, /email is being sent/);
    expect(await tx.registration.count({ where: { eventId: camp().id } })).toBe(
      26,
    );
  });
}, 60000);
