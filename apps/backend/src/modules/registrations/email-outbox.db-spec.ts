import { randomUUID } from 'node:crypto';
import { LEASE_MS, MAX_ATTEMPTS } from '@/core/email/delivery-policy';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EmailDelivery, Registration } from '@/generated/prisma/client';
import { EmailDeliveriesRepository } from '@/modules/registrations/repositories/email-deliveries.repository';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import { ParticipantUpdatesRepository } from '@/modules/registrations/repositories/participant-updates.repository';
import { RegistrationsRepository } from '@/modules/registrations/repositories/registrations.repository';
import { EmailRecoveryService } from '@/modules/registrations/services/email-recovery.service';
import { ParticipantUpdateService } from '@/modules/registrations/services/participant-update.service';
import { RegistrationConfirmationService } from '@/modules/registrations/services/registration-confirmation.service';
import { confirmationProviders, Mailbox } from '@/testing/confirmation-mail';
import {
  createEvent,
  createOrganization,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// A test can hold the next preparations back, one gate each, in call order.
const mockRenderGates: Promise<void>[] = [];
jest.mock('@/core/email/render', () => ({
  renderEmail: async (_template: unknown, props: object): Promise<string> => {
    await mockRenderGates.shift();
    return JSON.stringify(props);
  },
}));

// Restart-safe sending: queued, delayed and abandoned messages are picked up
// again, one backend at a time, with bounded attempts and a final state.
// Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

let app: INestApplication;
let prisma: PrismaService;
let recovery: EmailRecoveryService;
let outbox: EmailDeliveriesRepository;
const mailbox = new Mailbox();

beforeAll(async () => {
  // The scan is driven by the tests; a timer would take their rows.
  process.env.EMAIL_RECOVERY_INTERVAL_MS = '0';
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    providers: [
      ...confirmationProviders(mailbox),
      RegistrationsRepository,
      EmailRecoveryService,
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.init();
  prisma = app.get(PrismaService);
  recovery = app.get(EmailRecoveryService);
  outbox = app.get(EmailDeliveriesRepository);
});

beforeEach(() => mailbox.reset());
afterAll(() => app.close());

const registrationOwing = async (): Promise<Registration> => {
  const organization = await createOrganization(prisma);
  const created = await createEvent(prisma, {
    organizationId: organization.id,
    terms: [
      {
        startDate: '2027-07-01',
        endDate: '2027-07-07',
        label: 'T1',
        priceMinor: 300_000,
      },
    ],
  });
  return createRegistration(prisma, {
    event: created.event,
    terms: [{ term: created.terms[0], status: 'confirmed' }],
  });
};

const queueUpdate = async (
  registration: Registration,
): Promise<EmailDelivery> => {
  await prisma.$transaction((tx) =>
    queueParticipantUpdate(tx, {
      registrationId: registration.id,
      reason: 'organizerChange',
      dedupKey: randomUUID(),
    }),
  );
  return prisma.emailDelivery.findFirstOrThrow({
    where: { registrationId: registration.id },
  });
};

const queueConfirmation = (
  registration: Registration,
): Promise<EmailDelivery> =>
  prisma.emailDelivery.create({
    data: {
      type: 'registration_confirmation',
      recipientEmail: registration.email,
      registrationId: registration.id,
      participantAccountId: registration.participantAccountId,
    },
  });

const reload = (id: string): Promise<EmailDelivery> =>
  prisma.emailDelivery.findUniqueOrThrow({ where: { id } });

describe('recovery after a restart', () => {
  it('sends what was queued but never dispatched, a confirmation and an update', async () => {
    const registration = await registrationOwing();
    const confirmation = await queueConfirmation(registration);
    const update = await queueUpdate(registration);

    await recovery.scan(registration.id);

    expect(mailbox.sent).toHaveLength(2);
    expect((await reload(confirmation.id)).status).toBe('accepted');
    expect(await reload(update.id)).toMatchObject({
      status: 'accepted',
      attempts: 1,
      leaseExpiresAt: null,
    });
  });

  it('takes over a delivery whose sender died once the lease has run out', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);
    const crashed = await outbox.claim(update.id, new Date());
    expect(crashed).toBe(1);

    await recovery.scan(registration.id);
    // The lease is still valid: the other sender may be working.
    expect(mailbox.sent).toHaveLength(0);

    await prisma.emailDelivery.update({
      where: { id: update.id },
      data: { leaseExpiresAt: new Date(Date.now() - LEASE_MS) },
    });
    await recovery.scan(registration.id);

    expect(mailbox.sent).toHaveLength(1);
    expect(await reload(update.id)).toMatchObject({
      status: 'accepted',
      attempts: 2,
    });
  });

  it('ends a delivery abandoned on its last attempt as failed', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);
    await prisma.emailDelivery.update({
      where: { id: update.id },
      data: {
        status: 'sending',
        attempts: MAX_ATTEMPTS,
        leaseExpiresAt: new Date(Date.now() - 1000),
      },
    });

    await recovery.scan(registration.id);

    expect(mailbox.sent).toHaveLength(0);
    expect(await reload(update.id)).toMatchObject({
      status: 'failed',
      errorCode: 'abandoned',
    });
  });

  it('ends a magic-link send that never settled, which cannot be redone', async () => {
    const registration = await registrationOwing();
    const link = await prisma.emailDelivery.create({
      data: {
        type: 'participant_magic_link',
        recipientEmail: registration.email,
        participantAccountId: registration.participantAccountId,
        createdAt: new Date(Date.now() - 60 * 60_000),
      },
    });

    await recovery.scan(registration.id);

    expect(mailbox.sent).toHaveLength(0);
    expect(await reload(link.id)).toMatchObject({
      status: 'failed',
      errorCode: 'abandoned',
    });
  });
});

describe('order of updates', () => {
  it('does not send a newer update before an older one waiting for a retry', async () => {
    const registration = await registrationOwing();
    const older = await queueUpdate(registration);
    const newer = await queueUpdate(registration);
    mailbox.failWith = 'connection reset';
    expect(await outbox.claim(older.id, new Date())).toBe(1);
    await outbox.fail(
      older.id,
      1,
      { retry: true, code: 'provider_unavailable' },
      'down',
      new Date(),
    );
    mailbox.failWith = null;

    await recovery.scan(registration.id);

    expect(mailbox.sent).toHaveLength(0);
    expect((await reload(newer.id)).status).toBe('pending');
  });
});

describe('recovery batches', () => {
  it('does not let updates held back by an older retry fill the batch', async () => {
    const blocked = await registrationOwing();
    const older = await queueUpdate(blocked);
    await queueUpdate(blocked);
    await queueUpdate(blocked);
    await prisma.emailDelivery.update({
      where: { id: older.id },
      data: { nextAttemptAt: new Date(Date.now() + 60 * 60_000) },
    });
    const ready = await registrationOwing();
    const readyUpdate = await queueUpdate(ready);

    // Scoped to the two registrations: the batch of 2 would be taken by the
    // blocked updates, which are older than the ready one.
    const due = [
      ...(await outbox.findDueIds(new Date(), {
        type: 'participant_update',
        registrationId: blocked.id,
        limit: 2,
      })),
      ...(await outbox.findDueIds(new Date(), {
        type: 'participant_update',
        registrationId: ready.id,
        limit: 2,
      })),
    ];

    expect(due).toEqual([readyUpdate.id]);
  });
});

describe('an attempt that was given up', () => {
  it('cannot hand the message to the mailer after another attempt sent it', async () => {
    process.env.EMAIL_PREPARE_DEADLINE_MS = '50';
    const registration = await registrationOwing();
    const confirmation = await queueConfirmation(registration);
    const confirmations = app.get(RegistrationConfirmationService);
    let release!: () => void;
    mockRenderGates.push(new Promise<void>((resolve) => (release = resolve)));

    // The first attempt is stuck preparing, gives up at the deadline and is
    // put back for a retry.
    await confirmations.process(confirmation.id);
    expect(await reload(confirmation.id)).toMatchObject({
      status: 'pending',
      attempts: 1,
      errorCode: 'provider_unavailable',
    });
    expect(mailbox.sent).toHaveLength(0);

    // The next attempt prepares at once and sends.
    await prisma.emailDelivery.update({
      where: { id: confirmation.id },
      data: { nextAttemptAt: new Date(Date.now() - 1000) },
    });
    await confirmations.process(confirmation.id);
    expect(mailbox.sent).toHaveLength(1);

    // The first attempt wakes up: it must not call the mailer, and must not
    // touch what the second one recorded.
    release();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mailbox.sent).toHaveLength(1);
    expect(await reload(confirmation.id)).toMatchObject({
      status: 'accepted',
      attempts: 2,
    });
    delete process.env.EMAIL_PREPARE_DEADLINE_MS;
  });
});

describe('a worker that lost its lease while loading', () => {
  it('does not call the mailer after another worker took over and sent', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);
    const updates = app.get(ParticipantUpdateService);
    const original = app
      .get(ParticipantUpdatesRepository)
      .load.bind(app.get(ParticipantUpdatesRepository));
    let release!: () => void;
    const paused = new Promise<void>((resolve) => (release = resolve));
    const load = jest
      .spyOn(ParticipantUpdatesRepository.prototype, 'load')
      .mockImplementationOnce(async (id) => {
        await paused;
        return original(id);
      });

    // The first worker claims the delivery and stalls while loading it.
    const first = updates.process(update.id);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await reload(update.id)).toMatchObject({
      status: 'sending',
      attempts: 1,
    });
    // Its lease runs out; the second worker takes over and sends.
    await prisma.emailDelivery.update({
      where: { id: update.id },
      data: { leaseExpiresAt: new Date(Date.now() - 1000) },
    });
    await updates.process(update.id);
    expect(mailbox.sent).toHaveLength(1);

    // The first worker continues: it must not call the mailer.
    release();
    await first;
    load.mockRestore();

    expect(mailbox.sent).toHaveLength(1);
    expect(await reload(update.id)).toMatchObject({
      status: 'accepted',
      attempts: 2,
    });
  });
});

describe('concurrent backends', () => {
  it('gives a delivery to exactly one of several scans', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);

    await Promise.all([
      outbox.claim(update.id, new Date()),
      outbox.claim(update.id, new Date()),
      outbox.claim(update.id, new Date()),
    ]).then((claims) => expect(claims.filter(Boolean)).toEqual([1]));
  });

  it('does not let a sender that lost its lease overwrite the new one', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);
    const first = (await outbox.claim(update.id, new Date())) as number;
    await prisma.emailDelivery.update({
      where: { id: update.id },
      data: { leaseExpiresAt: new Date(Date.now() - 1000) },
    });
    const second = (await outbox.claim(update.id, new Date())) as number;

    expect(await outbox.accept(update.id, first, 'late')).toBe(false);
    expect(await outbox.accept(update.id, second, 'msg')).toBe(true);
    expect(await reload(update.id)).toMatchObject({
      status: 'accepted',
      providerMessageId: 'msg',
    });
  });
});

describe('failures', () => {
  it('retries a temporary failure later and then succeeds', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);
    mailbox.failWith = 'connection reset';

    await recovery.scan(registration.id);

    const waiting = await reload(update.id);
    expect(waiting).toMatchObject({
      status: 'pending',
      attempts: 1,
      errorCode: 'provider_unavailable',
    });
    expect(waiting.nextAttemptAt!.getTime()).toBeGreaterThan(Date.now());

    // Not yet due: nothing is sent, nothing is tried.
    mailbox.failWith = null;
    await recovery.scan(registration.id);
    expect(mailbox.sent).toHaveLength(0);

    await prisma.emailDelivery.update({
      where: { id: update.id },
      data: { nextAttemptAt: new Date(Date.now() - 1000) },
    });
    await recovery.scan(registration.id);

    expect(mailbox.sent).toHaveLength(1);
    expect(await reload(update.id)).toMatchObject({
      status: 'accepted',
      attempts: 2,
      errorCode: null,
      errorMessage: null,
    });
  });

  it('stops after the attempt limit with a final failed state', async () => {
    const registration = await registrationOwing();
    const update = await queueUpdate(registration);
    mailbox.failWith = 'connection reset';

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      await prisma.emailDelivery.update({
        where: { id: update.id },
        data: { nextAttemptAt: new Date(Date.now() - 1000) },
      });
      await recovery.scan(registration.id);
    }

    expect(await reload(update.id)).toMatchObject({
      status: 'failed',
      attempts: MAX_ATTEMPTS,
      errorCode: 'provider_unavailable',
      nextAttemptAt: null,
    });
  });

  it('does not retry a rejected recipient', async () => {
    const registration = await registrationOwing();
    const confirmation = await queueConfirmation(registration);
    mailbox.failWith = '550 mailbox does not exist';
    mailbox.failReply = 550;

    await recovery.scan(registration.id);

    expect(await reload(confirmation.id)).toMatchObject({
      status: 'failed',
      attempts: 1,
      errorCode: 'recipient_rejected',
    });
  });
});
