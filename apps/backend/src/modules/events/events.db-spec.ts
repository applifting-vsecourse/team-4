import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { EventChangeApprovalController } from '@/modules/events/controllers/event-change-approval.controller';
import { EventPaymentSettingsController } from '@/modules/events/controllers/event-payment-settings.controller';
import { EventPhotosController } from '@/modules/events/controllers/event-photos.controller';
import { EventPresentationController } from '@/modules/events/controllers/event-presentation.controller';
import { EventTermsController } from '@/modules/events/controllers/event-terms.controller';
import { EventsController } from '@/modules/events/controllers/events.controller';
import { PublicCatalogController } from '@/modules/events/controllers/public-catalog.controller';
import { PublicEventsController } from '@/modules/events/controllers/public-events.controller';
import { EventsRepository } from '@/modules/events/repositories/events.repository';
import { EventPhotosService } from '@/modules/events/services/event-photos.service';
import { EventsService } from '@/modules/events/services/events.service';
import { FreeLimitsRepository } from '@/modules/plans/repositories/free-limits.repository';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';
import { Config } from '@/shared/config/config.service';
import {
  createEvent,
  createOrganization,
  createOrganizer,
  createPayment,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// S2-04, S2-06 and S2-09 through the HTTP API against a real database: controllers, validation,
// service rules, the event row lock and the constraints together. Only the
// BetterAuth session is replaced: the `x-test-user` header names the caller.
// Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

// The real guard pulls in BetterAuth, which is ESM-only and cannot load under
// Jest's CommonJS runtime, so the whole guard module is replaced (jest.mock is
// hoisted above the imports).
jest.mock('@/shared/auth/guards/authenticated-user.guard', () => ({
  AuthenticatedUserGuard: class {
    canActivate(context: {
      switchToHttp: () => {
        getRequest: () => {
          headers: Record<string, unknown>;
          session?: { user: { id: string } };
        };
      };
    }): boolean {
      const request = context.switchToHttp().getRequest();
      const id = request.headers['x-test-user'];
      if (typeof id !== 'string') return false;
      request.session = { user: { id } };
      return true;
    }
  },
}));

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [
      EventsController,
      EventTermsController,
      EventChangeApprovalController,
      EventPaymentSettingsController,
      PublicEventsController,
      EventPresentationController,
      EventPhotosController,
      PublicCatalogController,
    ],
    providers: [
      EventsService,
      EventPhotosService,
      EventsRepository,
      FreeLimitsService,
      FreeLimitsRepository,
      {
        provide: Config,
        useValue: {
          frontendUrl: 'http://app.test',
          backendUrl: 'http://api.test',
        },
      },
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

afterAll(() => app.close());

// Response bodies are asserted field by field; typing every DTO here adds nothing.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Call = { status: number; body: any };

const call = async (
  userId: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-test-user': userId },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const BASICS = {
  name: 'Lesní dobrodružství 2027',
  description: 'Letní tábor',
  location: 'Podlesí',
};

const FIRST = {
  label: '1. turnus',
  startDate: '2027-07-01',
  endDate: '2027-07-07',
  priceMinor: 790000,
};

/** An own organization with one draft event. */
const draftEvent = async (): Promise<{
  ownerId: string;
  path: string;
  organizationId: string;
}> => {
  const owner = await createOrganizer(prisma);
  const organization = await createOrganization(prisma, { ownerId: owner.id });
  const created = await call(
    owner.id,
    'POST',
    `organizations/${organization.id}/events`,
    { ...BASICS, submissionKey: randomUUID() },
  );
  expect(created.status).toBe(201);
  return {
    ownerId: owner.id,
    organizationId: organization.id,
    path: `organizations/${organization.id}/events/${created.body.id}`,
  };
};

describe('creating and editing an event', () => {
  it('creates a draft without terms that is listed in its organization', async () => {
    const { ownerId, organizationId, path } = await draftEvent();

    const detail = await call(ownerId, 'GET', path);
    expect(detail.body).toMatchObject({
      ...BASICS,
      status: 'draft',
      isLocked: false,
      terms: [],
    });

    const list = await call(
      ownerId,
      'GET',
      `organizations/${organizationId}/events`,
    );
    expect(list.body).toEqual([
      expect.objectContaining({
        name: BASICS.name,
        description: BASICS.description,
        status: 'draft',
        termCount: 0,
        period: null,
      }),
    ]);
  });

  it.each(['name', 'description', 'location'])(
    'rejects a missing or blank %s',
    async (field) => {
      const { ownerId, organizationId } = await draftEvent();
      for (const value of [undefined, '   ']) {
        const response = await call(
          ownerId,
          'POST',
          `organizations/${organizationId}/events`,
          { ...BASICS, [field]: value, submissionKey: randomUUID() },
        );
        expect(response.status).toBe(400);
      }
    },
  );

  it('changes only the edited event', async () => {
    const first = await draftEvent();
    const other = await call(
      first.ownerId,
      'POST',
      `organizations/${first.organizationId}/events`,
      { ...BASICS, name: 'Jiná akce', submissionKey: randomUUID() },
    );

    const updated = await call(first.ownerId, 'PUT', first.path, {
      name: ' Nový název ',
      description: 'Nový popis',
      location: 'Nové místo',
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      name: 'Nový název',
      description: 'Nový popis',
      location: 'Nové místo',
    });

    const untouched = await call(
      first.ownerId,
      'GET',
      `organizations/${first.organizationId}/events/${other.body.id}`,
    );
    expect(untouched.body.name).toBe('Jiná akce');
  });
});

describe('terms', () => {
  it('stores several terms with their dates and prices, sorted by start', async () => {
    const { ownerId, path } = await draftEvent();
    await call(ownerId, 'POST', `${path}/terms`, {
      label: '2. turnus',
      startDate: '2027-07-08',
      endDate: '2027-07-08',
      priceMinor: 0,
    });
    await call(ownerId, 'POST', `${path}/terms`, {
      ...FIRST,
      priceMinor: 790050,
    });

    const detail = await call(ownerId, 'GET', path);
    expect(detail.body.terms).toEqual([
      expect.objectContaining({
        label: '1. turnus',
        startDate: '2027-07-01',
        endDate: '2027-07-07',
        priceMinor: 790050,
        capacity: 0,
      }),
      expect.objectContaining({
        label: '2. turnus',
        startDate: '2027-07-08',
        endDate: '2027-07-08',
        priceMinor: 0,
      }),
    ]);
  });

  it.each([
    ['a missing label', { label: '' }],
    ['a missing price', { priceMinor: undefined }],
    ['a negative price', { priceMinor: -100 }],
    ['a fraction of a haléř', { priceMinor: 100.5 }],
    ['a price as text', { priceMinor: '7900' }],
    ['an impossible date', { startDate: '2027-02-30' }],
    ['a date with time', { startDate: '2027-07-01T00:00:00Z' }],
    ['a missing end', { endDate: undefined }],
  ])('rejects %s', async (_case, overrides) => {
    const { ownerId, path } = await draftEvent();
    const response = await call(ownerId, 'POST', `${path}/terms`, {
      ...FIRST,
      ...overrides,
    });
    expect(response.status).toBe(400);
    expect((await call(ownerId, 'GET', path)).body.terms).toEqual([]);
  });

  it('accepts 366 calendar days including a leap year and rejects 367, on add and on edit', async () => {
    const { ownerId, path } = await draftEvent();
    const year = {
      ...FIRST,
      startDate: '2028-01-01',
      endDate: '2028-12-31',
    };
    const added = await call(ownerId, 'POST', `${path}/terms`, year);
    expect(added.status).toBe(201);

    const tooLong = { ...year, endDate: '2029-01-01' };
    const refused = await call(ownerId, 'POST', `${path}/terms`, {
      ...tooLong,
      startDate: '2030-01-01',
      endDate: '2031-01-02',
    });
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({
      code: 'term_dates',
      field: 'endDate',
    });

    const termId = added.body.terms[0].id;
    const edited = await call(
      ownerId,
      'PUT',
      `${path}/terms/${termId}`,
      tooLong,
    );
    expect(edited.status).toBe(400);
    expect(edited.body).toMatchObject({ code: 'term_dates' });
    const kept = await call(ownerId, 'GET', path);
    expect(kept.body.terms[0].endDate).toBe('2028-12-31');
  });

  it('keeps an existing longer term and lets it be shortened', async () => {
    const { ownerId, path } = await draftEvent();
    const eventId = path.split('/').pop() as string;
    const term = await prisma.eventTerm.create({
      data: {
        eventId,
        label: 'Dlouhý',
        startDate: new Date('2027-01-01T00:00:00Z'),
        endDate: new Date('2028-06-30T00:00:00Z'),
        priceMinor: 0,
      },
    });
    expect((await call(ownerId, 'GET', path)).body.terms[0].endDate).toBe(
      '2028-06-30',
    );
    const shortened = await call(ownerId, 'PUT', `${path}/terms/${term.id}`, {
      ...FIRST,
      endDate: '2027-12-31',
    });
    expect(shortened.status).toBe(200);
  });

  it('rejects an end before the start, on add and on edit', async () => {
    const { ownerId, path } = await draftEvent();
    const backwards = {
      ...FIRST,
      startDate: '2027-07-07',
      endDate: '2027-07-06',
    };

    const added = await call(ownerId, 'POST', `${path}/terms`, backwards);
    expect(added.status).toBe(400);
    expect(added.body).toMatchObject({ code: 'term_dates', field: 'endDate' });

    const termId = (await call(ownerId, 'POST', `${path}/terms`, FIRST)).body
      .terms[0].id;
    const edited = await call(
      ownerId,
      'PUT',
      `${path}/terms/${termId}`,
      backwards,
    );
    expect(edited.status).toBe(400);
    expect((await call(ownerId, 'GET', path)).body.terms[0]).toMatchObject(
      FIRST,
    );
  });

  it('rejects a shared boundary day and allows the next day, on add and on edit', async () => {
    const { ownerId, path } = await draftEvent();
    await call(ownerId, 'POST', `${path}/terms`, FIRST);

    const overlapping = await call(ownerId, 'POST', `${path}/terms`, {
      label: '2. turnus',
      startDate: '2027-07-07',
      endDate: '2027-07-10',
      priceMinor: 0,
    });
    expect(overlapping.status).toBe(409);
    expect(overlapping.body).toMatchObject({ code: 'term_overlap' });

    const adjacent = await call(ownerId, 'POST', `${path}/terms`, {
      label: '2. turnus',
      startDate: '2027-07-08',
      endDate: '2027-07-10',
      priceMinor: 0,
    });
    expect(adjacent.status).toBe(201);
    const second = adjacent.body.terms[1];

    const moved = await call(ownerId, 'PUT', `${path}/terms/${second.id}`, {
      ...second,
      id: undefined,
      capacity: undefined,
      programmeItemCount: undefined,
      startDate: '2027-07-05',
    });
    expect(moved.status).toBe(409);
    expect((await call(ownerId, 'GET', path)).body.terms[1].startDate).toBe(
      '2027-07-08',
    );
  });

  it('allows overlapping terms in different events', async () => {
    const first = await draftEvent();
    const second = await draftEvent();
    expect(
      (await call(first.ownerId, 'POST', `${first.path}/terms`, FIRST)).status,
    ).toBe(201);
    expect(
      (await call(second.ownerId, 'POST', `${second.path}/terms`, FIRST))
        .status,
    ).toBe(201);
  });

  it('edits one term without changing another and removes the last one', async () => {
    const { ownerId, path } = await draftEvent();
    await call(ownerId, 'POST', `${path}/terms`, FIRST);
    const [first, second] = (
      await call(ownerId, 'POST', `${path}/terms`, {
        label: '2. turnus',
        startDate: '2027-07-08',
        endDate: '2027-07-14',
        priceMinor: 650000,
      })
    ).body.terms;

    await call(ownerId, 'PUT', `${path}/terms/${first.id}`, {
      ...FIRST,
      label: '1. turnus (zkrácený)',
      endDate: '2027-07-05',
      priceMinor: 12345,
    });
    const terms = (await call(ownerId, 'GET', path)).body.terms;
    expect(terms[0]).toMatchObject({
      endDate: '2027-07-05',
      priceMinor: 12345,
    });
    expect(terms[1]).toEqual(second);

    await call(ownerId, 'DELETE', `${path}/terms/${first.id}`);
    const removed = await call(ownerId, 'DELETE', `${path}/terms/${second.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.terms).toEqual([]);
  });

  it('refuses a term of another event addressed through this one', async () => {
    const first = await draftEvent();
    const other = await call(
      first.ownerId,
      'POST',
      `organizations/${first.organizationId}/events`,
      { ...BASICS, submissionKey: randomUUID() },
    );
    const foreignTermId = (
      await call(
        first.ownerId,
        'POST',
        `organizations/${first.organizationId}/events/${other.body.id}/terms`,
        FIRST,
      )
    ).body.terms[0].id;

    expect(
      (
        await call(
          first.ownerId,
          'DELETE',
          `${first.path}/terms/${foreignTermId}`,
        )
      ).status,
    ).toBe(404);
  });
});

describe('locking after the first opening', () => {
  it.each(['open', 'closed'] as const)(
    'refuses every change on an event that is %s, and keeps the data',
    async (status) => {
      const owner = await createOrganizer(prisma);
      const organization = await createOrganization(prisma, {
        ownerId: owner.id,
      });
      const { event, terms } = await createEvent(prisma, {
        organizationId: organization.id,
        status,
        terms: [{ startDate: '2027-07-01', endDate: '2027-07-07' }],
      });
      const path = `organizations/${organization.id}/events/${event.id}`;
      const termPath = `${path}/terms/${terms[0].id}`;
      const before = (await call(owner.id, 'GET', path)).body;
      expect(before.isLocked).toBe(true);

      const attempts = [
        await call(owner.id, 'PUT', path, BASICS),
        await call(owner.id, 'POST', `${path}/terms`, {
          ...FIRST,
          startDate: '2027-08-01',
          endDate: '2027-08-02',
        }),
        await call(owner.id, 'PUT', termPath, FIRST),
        await call(owner.id, 'DELETE', termPath),
      ];
      for (const attempt of attempts) {
        expect(attempt.status).toBe(409);
        expect(attempt.body).toMatchObject({ code: 'event_locked' });
      }
      expect((await call(owner.id, 'GET', path)).body).toEqual(before);
    },
  );

  it('stays locked after closing a re-opened event', async () => {
    const owner = await createOrganizer(prisma);
    const organization = await createOrganization(prisma, {
      ownerId: owner.id,
    });
    const { event } = await createEvent(prisma, {
      organizationId: organization.id,
      status: 'open',
    });
    await prisma.event.update({
      where: { id: event.id },
      data: { status: 'closed' },
    });
    const path = `organizations/${organization.id}/events/${event.id}`;
    expect((await call(owner.id, 'PUT', path, BASICS)).status).toBe(409);
  });
});

const ACCOUNT = {
  bankAccountPrefix: '19',
  bankAccountNumber: '2000145399',
  bankCode: '0800',
  paymentReminderDays: 14,
};

describe('payment settings', () => {
  it('starts empty and keeps the saved values after reloading', async () => {
    const { ownerId, path } = await draftEvent();
    expect((await call(ownerId, 'GET', path)).body.paymentSettings).toBeNull();

    const saved = await call(
      ownerId,
      'PUT',
      `${path}/payment-settings`,
      ACCOUNT,
    );
    expect(saved.status).toBe(200);
    expect(saved.body.paymentSettings).toEqual(ACCOUNT);
    expect((await call(ownerId, 'GET', path)).body.paymentSettings).toEqual(
      ACCOUNT,
    );
  });

  it('accepts a reminder period of more than a year', async () => {
    const { ownerId, path } = await draftEvent();
    const saved = await call(ownerId, 'PUT', `${path}/payment-settings`, {
      ...ACCOUNT,
      paymentReminderDays: 366,
    });
    expect(saved.status).toBe(200);
    expect(saved.body.paymentSettings.paymentReminderDays).toBe(366);
  });

  it('rejects the old deadline contract instead of accepting an alias', async () => {
    const { ownerId, path } = await draftEvent();
    const { paymentReminderDays, ...account } = ACCOUNT;
    const attempt = await call(ownerId, 'PUT', `${path}/payment-settings`, {
      ...account,
      paymentDueDays: paymentReminderDays,
    });
    expect(attempt.status).toBe(400);
    expect((await call(ownerId, 'GET', path)).body.paymentSettings).toBeNull();
  });

  it('accepts the largest value the column holds', async () => {
    const { ownerId, path } = await draftEvent();
    const saved = await call(ownerId, 'PUT', `${path}/payment-settings`, {
      ...ACCOUNT,
      paymentReminderDays: 2_147_483_647,
    });
    expect(saved.status).toBe(200);
    expect(saved.body.paymentSettings.paymentReminderDays).toBe(2_147_483_647);
  });

  it('accepts an account without a prefix', async () => {
    const { ownerId, path } = await draftEvent();
    const saved = await call(ownerId, 'PUT', `${path}/payment-settings`, {
      ...ACCOUNT,
      bankAccountPrefix: '',
      bankAccountNumber: '123457',
    });
    expect(saved.status).toBe(200);
    expect(saved.body.paymentSettings).toEqual({
      ...ACCOUNT,
      bankAccountPrefix: null,
      bankAccountNumber: '123457',
    });
  });

  it.each([
    ['bankAccountNumber', { bankAccountNumber: '2000145398' }],
    ['bankAccountNumber', { bankAccountNumber: '12a' }],
    ['bankAccountNumber', { bankAccountNumber: '' }],
    ['bankAccountPrefix', { bankAccountPrefix: '20' }],
    ['bankAccountPrefix', { bankAccountPrefix: '1234567' }],
    ['bankCode', { bankCode: '80' }],
    ['paymentReminderDays', { paymentReminderDays: 0 }],
    ['paymentReminderDays', { paymentReminderDays: -3 }],
    ['paymentReminderDays', { paymentReminderDays: 2_147_483_648 }],
    ['paymentReminderDays', { paymentReminderDays: 1.5 }],
    ['paymentReminderDays', { paymentReminderDays: '14' }],
  ])(
    'refuses an invalid %s and keeps the stored settings',
    async (field, change) => {
      const { ownerId, path } = await draftEvent();
      await call(ownerId, 'PUT', `${path}/payment-settings`, ACCOUNT);

      const attempt = await call(ownerId, 'PUT', `${path}/payment-settings`, {
        ...ACCOUNT,
        ...change,
      });
      expect(attempt.status).toBe(400);
      expect(attempt.body).toMatchObject({ field });
      expect(typeof attempt.body.message).toBe('string');
      expect((await call(ownerId, 'GET', path)).body.paymentSettings).toEqual(
        ACCOUNT,
      );
    },
  );

  it('changes the settings after opening without touching existing registrations', async () => {
    const owner = await createOrganizer(prisma);
    const organization = await createOrganization(prisma, {
      ownerId: owner.id,
    });
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      status: 'open',
      terms: [{ startDate: '2027-07-01', endDate: '2027-07-07' }],
      rooms: [{ baseBeds: 2, termIndexes: [0] }],
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    await prisma.registration.update({
      where: { id: registration.id },
      data: { paymentReminderAt: new Date('2026-10-01T10:00:00Z') },
    });
    await createPayment(prisma, {
      registration,
      recordedById: owner.id,
      amountMinor: 5_000,
    });
    const registrationQuery = {
      where: { id: registration.id },
      include: { terms: true, payments: true },
    } as const;
    const before =
      await prisma.registration.findUniqueOrThrow(registrationQuery);
    const availabilityBefore = await prisma.roomTermAvailability.findMany({
      where: { eventId: event.id },
    });
    const path = `organizations/${organization.id}/events/${event.id}`;
    const changedSettings = { ...ACCOUNT, paymentReminderDays: 30 };

    const changed = await call(
      owner.id,
      'PUT',
      `${path}/payment-settings`,
      changedSettings,
    );
    expect(changed.status).toBe(200);
    expect(changed.body.isLocked).toBe(true);
    expect(changed.body.paymentSettings).toEqual(changedSettings);

    expect(
      await prisma.registration.findUniqueOrThrow(registrationQuery),
    ).toEqual(before);
    expect(
      await prisma.roomTermAvailability.findMany({
        where: { eventId: event.id },
      }),
    ).toEqual(availabilityBefore);
  });

  it('answers 404 to another organizer', async () => {
    const { path } = await draftEvent();
    const stranger = await createOrganizer(prisma);
    const attempt = await call(
      stranger.id,
      'PUT',
      `${path}/payment-settings`,
      ACCOUNT,
    );
    expect(attempt.status).toBe(404);
    expect(attempt.body.message).toBe('Záznam není dostupný');
  });
});

describe('organization isolation', () => {
  it('answers 404 to another organizer for reads and every write', async () => {
    const { path, organizationId } = await draftEvent();
    const stranger = await createOrganizer(prisma);

    const attempts = [
      await call(stranger.id, 'GET', `organizations/${organizationId}/events`),
      await call(
        stranger.id,
        'POST',
        `organizations/${organizationId}/events`,
        { ...BASICS, submissionKey: randomUUID() },
      ),
      await call(stranger.id, 'GET', path),
      await call(stranger.id, 'PUT', path, BASICS),
      await call(stranger.id, 'POST', `${path}/terms`, FIRST),
    ];
    for (const attempt of attempts) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.message).toBe('Záznam není dostupný');
    }
  });

  it('does not reach an event through another own organization', async () => {
    const { ownerId, path } = await draftEvent();
    const otherOrganization = await createOrganization(prisma, { ownerId });
    const eventId = path.split('/').pop();
    const response = await call(
      ownerId,
      'GET',
      `organizations/${otherOrganization.id}/events/${eventId}`,
    );
    expect(response.status).toBe(404);
  });
});

// S2-06: opening registration and the public link.

/** A draft with one term (free is fine) and the account, ready to open. */
const readyEvent = async (): Promise<
  Awaited<ReturnType<typeof draftEvent>> & { eventId: string }
> => {
  const draft = await draftEvent();
  await call(draft.ownerId, 'POST', `${draft.path}/terms`, {
    ...FIRST,
    priceMinor: 0,
  });
  await call(draft.ownerId, 'PUT', `${draft.path}/payment-settings`, ACCOUNT);
  return { ...draft, eventId: draft.path.split('/').pop() as string };
};

const publicCall = async (publicId: string): Promise<Call> => {
  const response = await fetch(`${baseUrl}/public/events/${publicId}`);
  return { status: response.status, body: await response.json() };
};

describe('opening registration', () => {
  it('lists everything missing on a new draft and refuses to open it', async () => {
    const { ownerId, path } = await draftEvent();
    const eventId = path.split('/').pop();
    const draft = await call(ownerId, 'GET', path);
    expect(draft.body.openingBlockers).toEqual(['terms', 'paymentSettings']);

    const refused = await call(ownerId, 'POST', `${path}/open-registration`);
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({
      code: 'opening_conditions_not_met',
      blockers: ['terms', 'paymentSettings'],
    });
    const stored = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(stored).toMatchObject({ status: 'draft', firstOpenedAt: null });
  });

  it.each([
    ['name', { name: '' }],
    ['description', { description: ' ' }],
    ['location', { location: '' }],
    ['paymentSettings', { bankAccountNumber: '2000145398' }],
  ])(
    'refuses to open when %s is missing or invalid, checked by the server',
    async (blocker, change) => {
      const { ownerId, path, eventId } = await readyEvent();
      // The readyEvent term is free, which needs no payment settings (S3-C04).
      await prisma.eventTerm.updateMany({
        where: { eventId },
        data: { priceMinor: 100 },
      });
      await prisma.event.update({ where: { id: eventId }, data: change });

      const refused = await call(ownerId, 'POST', `${path}/open-registration`);
      expect(refused.status).toBe(409);
      expect(refused.body.blockers).toEqual([blocker]);
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
          .status,
      ).toBe('draft');
    },
  );

  it('opens a free event without payment settings (S3-C04)', async () => {
    const { ownerId, path } = await draftEvent();
    await call(ownerId, 'POST', `${path}/terms`, { ...FIRST, priceMinor: 0 });
    expect((await call(ownerId, 'GET', path)).body.openingBlockers).toEqual([]);

    const opened = await call(ownerId, 'POST', `${path}/open-registration`);
    expect(opened.status).toBe(200);
    expect(opened.body.status).toBe('open');
  });

  it('requires payment settings once one term is paid (S3-C04)', async () => {
    const { ownerId, path } = await draftEvent();
    await call(ownerId, 'POST', `${path}/terms`, { ...FIRST, priceMinor: 0 });
    await call(ownerId, 'POST', `${path}/terms`, {
      label: '2. turnus',
      startDate: '2027-08-01',
      endDate: '2027-08-07',
      priceMinor: 100,
    });

    const refused = await call(ownerId, 'POST', `${path}/open-registration`);
    expect(refused.status).toBe(409);
    expect(refused.body.blockers).toEqual(['paymentSettings']);
  });

  it('opens an event without rooms and with a free term, and keeps it open', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    const before = await call(ownerId, 'GET', path);
    expect(before.body.openingBlockers).toEqual([]);
    expect(before.body.terms).toEqual([
      expect.objectContaining({ priceMinor: 0, capacity: 0 }),
    ]);

    const opened = await call(ownerId, 'POST', `${path}/open-registration`);
    expect(opened.status).toBe(200);
    expect(opened.body).toMatchObject({ status: 'open', isLocked: true });

    const stored = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(stored.status).toBe('open');
    expect(stored.firstOpenedAt).not.toBeNull();
    expect((await call(ownerId, 'GET', path)).body).toMatchObject({
      status: 'open',
      isLocked: true,
    });
  });

  it('locks the data from the first opening and keeps the public link', async () => {
    const { ownerId, path } = await readyEvent();
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;
    expect(publicId).toMatch(/^[A-Za-z0-9_-]{12}$/);
    await call(ownerId, 'PUT', path, { ...BASICS, name: 'Přejmenováno' });
    expect((await call(ownerId, 'GET', path)).body.publicId).toBe(publicId);

    await call(ownerId, 'POST', `${path}/open-registration`);

    expect((await call(ownerId, 'GET', path)).body.publicId).toBe(publicId);
    const attempts = [
      await call(ownerId, 'PUT', path, BASICS),
      await call(ownerId, 'POST', `${path}/terms`, {
        ...FIRST,
        startDate: '2027-08-01',
        endDate: '2027-08-02',
      }),
    ];
    for (const attempt of attempts) {
      expect(attempt.status).toBe(409);
      expect(attempt.body.code).toBe('event_locked');
    }
  });

  it('opens once when asked twice at the same time', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    const answers = await Promise.all([
      call(ownerId, 'POST', `${path}/open-registration`),
      call(ownerId, 'POST', `${path}/open-registration`),
    ]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);

    const first = (
      await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    ).firstOpenedAt;
    await call(ownerId, 'POST', `${path}/open-registration`);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
        .firstOpenedAt,
    ).toEqual(first);
  });

  it.each([
    [
      'its last term is removed',
      'terms',
      (tx: Prisma.TransactionClient, eventId: string): Promise<unknown> =>
        tx.eventTerm.deleteMany({ where: { eventId } }),
    ],
    [
      'its payment settings are cleared',
      'paymentSettings',
      async (tx: Prisma.TransactionClient, eventId: string) => {
        // Settings only matter while a term is paid (S3-C04).
        await tx.eventTerm.updateMany({
          where: { eventId },
          data: { priceMinor: 100 },
        });
        await tx.event.update({
          where: { id: eventId },
          data: {
            bankAccountPrefix: null,
            bankAccountNumber: null,
            bankCode: null,
            paymentReminderDays: null,
          },
        });
      },
    ],
  ])(
    'waits for a concurrent change and refuses when %s meanwhile',
    async (_name, blocker, change) => {
      const { ownerId, path, eventId } = await readyEvent();
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      let locked!: () => void;
      const hasLock = new Promise<void>((resolve) => (locked = resolve));

      // Another writer holds the event row lock and has made its change, but
      // has not committed yet.
      const writer = prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "event" WHERE "id" = ${eventId}::uuid FOR UPDATE`;
        await change(tx, eventId);
        locked();
        await released;
      });
      await hasLock;

      let settled = false;
      const opening = call(ownerId, 'POST', `${path}/open-registration`).then(
        (answer) => {
          settled = true;
          return answer;
        },
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(settled).toBe(false);

      release();
      await writer;
      const answer = await opening;
      expect(answer.status).toBe(409);
      expect(answer.body.blockers).toEqual([blocker]);
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
          .status,
      ).toBe('draft');
    },
  );

  it('does not open a closed event again', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    await call(ownerId, 'POST', `${path}/open-registration`);
    await prisma.event.update({
      where: { id: eventId },
      data: { status: 'closed' },
    });
    const refused = await call(ownerId, 'POST', `${path}/open-registration`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('event_not_draft');
  });

  it('answers 404 to another organizer and changes nothing', async () => {
    const { path, eventId } = await readyEvent();
    const stranger = await createOrganizer(prisma);
    const refused = await call(
      stranger.id,
      'POST',
      `${path}/open-registration`,
    );
    expect(refused.status).toBe(404);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).status,
    ).toBe('draft');
  });
});

describe('catalog publication', () => {
  const publication = (ownerId: string, path: string, isPublished: unknown) =>
    call(ownerId, 'PUT', `${path}/publication`, { isPublished });

  it('starts unpublished and keeps the state after reloading', async () => {
    const { ownerId, path } = await draftEvent();
    expect((await call(ownerId, 'GET', path)).body.isPublished).toBe(false);

    const published = await publication(ownerId, path, true);
    expect(published.status).toBe(200);
    expect(published.body.isPublished).toBe(true);
    expect((await call(ownerId, 'GET', path)).body.isPublished).toBe(true);

    const withdrawn = await publication(ownerId, path, false);
    expect(withdrawn.body.isPublished).toBe(false);
    expect((await call(ownerId, 'GET', path)).body.isPublished).toBe(false);
  });

  it('is independent of the registration status and the public link', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;

    await publication(ownerId, path, true);
    expect((await call(ownerId, 'GET', path)).body.status).toBe('draft');
    expect((await publicCall(publicId)).status).toBe(404);

    await call(ownerId, 'POST', `${path}/open-registration`);
    expect((await call(ownerId, 'GET', path)).body.isPublished).toBe(true);

    await publication(ownerId, path, false);
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(event.status).toBe('open');
    expect((await publicCall(publicId)).status).toBe(200);
  });

  it('can be changed after registration was opened and is idempotent', async () => {
    const { ownerId, path } = await readyEvent();
    await call(ownerId, 'POST', `${path}/open-registration`);
    expect((await publication(ownerId, path, true)).body.isPublished).toBe(
      true,
    );
    expect((await publication(ownerId, path, true)).body.isPublished).toBe(
      true,
    );
  });

  it('rejects a value that is not a boolean', async () => {
    const { ownerId, path } = await draftEvent();
    for (const value of ['true', 1, null, undefined]) {
      expect((await publication(ownerId, path, value)).status).toBe(400);
    }
    expect((await call(ownerId, 'GET', path)).body.isPublished).toBe(false);
  });

  it('answers 404 to another organizer and changes nothing', async () => {
    const { path, eventId } = await draftEvent().then((draft) => ({
      ...draft,
      eventId: draft.path.split('/').pop() as string,
    }));
    const stranger = await createOrganizer(prisma);
    const refused = await publication(stranger.id, path, true);
    expect(refused.status).toBe(404);
    expect(refused.body.message).toBe('Záznam není dostupný');
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
        .isPublished,
    ).toBe(false);
  });
});

describe('the public catalog pages', () => {
  const token = (): string =>
    `Kat${randomUUID().replace(/-/g, '').slice(0, 10)}`;

  const listCall = async (query: Record<string, string>): Promise<Call> => {
    const response = await fetch(
      `${baseUrl}/public/catalog/events?${new URLSearchParams(query)}`,
    );
    return { status: response.status, body: await response.json() };
  };

  /** Published events named `<mark> <index>`, one term each, in this order. */
  const published = async (
    mark: string,
    specs: {
      start?: string;
      status?: 'open' | 'closed';
      isPublished?: boolean;
    }[],
  ): Promise<string[]> => {
    const organization = await createOrganization(prisma);
    const ids: string[] = [];
    for (const [index, spec] of specs.entries()) {
      const { event } = await createEvent(prisma, {
        organizationId: organization.id,
        status: spec.status ?? 'open',
        terms: spec.start
          ? [{ startDate: spec.start, endDate: spec.start }]
          : [],
      });
      await prisma.event.update({
        where: { id: event.id },
        data: {
          name: `${mark} ${index}`,
          isPublished: spec.isPublished ?? true,
        },
      });
      ids.push(event.publicId);
    }
    return ids;
  };

  const walk = async (
    query: Record<string, string>,
  ): Promise<{ ids: string[]; sizes: number[] }> => {
    const ids: string[] = [];
    const sizes: number[] = [];
    let cursor: string | null = null;
    do {
      const page: Call = await listCall(cursor ? { ...query, cursor } : query);
      expect(page.status).toBe(200);
      sizes.push(page.body.items.length);
      ids.push(...page.body.items.map((i: { publicId: string }) => i.publicId));
      cursor = page.body.nextCursor;
    } while (cursor);
    return { ids, sizes };
  };

  it('continues in a stable order without repeating or skipping an event', async () => {
    const mark = token();
    const [c, a, b, none, d] = await published(mark, [
      { start: '2037-03-01' },
      { start: '2037-01-01' },
      { start: '2037-02-01' },
      {},
      { start: '2037-03-01' },
    ]);
    const { ids, sizes } = await walk({ q: mark, limit: '2' });
    expect(sizes).toEqual([2, 2, 1]);
    expect(ids).toEqual([a, b, c, d, none]);
  });

  it('applies filters to the whole matching set, not to the first page', async () => {
    const mark = token();
    const specs = Array.from({ length: 5 }, (_, i) => ({
      start: `2037-0${i + 1}-01`,
      status: i === 4 ? ('open' as const) : ('closed' as const),
    }));
    const ids = await published(mark, specs);

    const open = await listCall({ q: mark, open: 'true', limit: '2' });
    expect(
      open.body.items.map((i: { publicId: string }) => i.publicId),
    ).toEqual([ids[4]]);
    expect(open.body.nextCursor).toBeNull();

    const period = await listCall({
      q: mark,
      from: '2037-04-01',
      to: '2037-04-30',
    });
    expect(
      period.body.items.map((i: { publicId: string }) => i.publicId),
    ).toEqual([ids[3]]);
  });

  it('sorts names the Czech way and searches without case and diacritics', async () => {
    const mark = token();
    const ids = await published(
      mark,
      ['Hlava', 'Chata', 'Čáp', 'Cena'].map(() => ({ start: '2037-05-01' })),
    );
    const names = ['Hlava', 'Chata', 'Čáp', 'Cena'];
    for (const [index, name] of names.entries()) {
      await prisma.event.update({
        where: { publicId: ids[index] },
        data: { name: `${mark} ${name}` },
      });
    }
    const { ids: ordered } = await walk({ q: mark });
    // C < Č < H < Ch in the Czech alphabet.
    expect(ordered).toEqual([ids[3], ids[2], ids[0], ids[1]]);

    const found = await listCall({ q: `${mark} CAP`.toUpperCase() });
    expect(
      found.body.items.map((i: { publicId: string }) => i.publicId),
    ).toEqual([ids[2]]);
  });

  it('treats percent and underscore in a search literally', async () => {
    const mark = token();
    const [plain, wild] = await published(mark, [{}, {}]);
    await prisma.event.update({
      where: { publicId: wild },
      data: { name: `${mark} 100% _x` },
    });
    for (const q of [`${mark} 100%`, `${mark} 100% _`]) {
      const found = await listCall({ q });
      expect(
        found.body.items.map((i: { publicId: string }) => i.publicId),
      ).toEqual([wild]);
    }
    expect(plain).toBeDefined();
    expect((await listCall({ q: `${mark} %%` })).body.items).toEqual([]);
  });

  it('continues after the event the cursor points at was unpublished', async () => {
    const mark = token();
    const [a, b, c] = await published(mark, [
      { start: '2037-01-01' },
      { start: '2037-02-01' },
      { start: '2037-03-01' },
    ]);
    const first = await listCall({ q: mark, limit: '1' });
    expect(first.body.items[0].publicId).toBe(a);
    await prisma.event.update({
      where: { publicId: a },
      data: { isPublished: false },
    });
    const second = await listCall({
      q: mark,
      limit: '1',
      cursor: first.body.nextCursor,
    });
    expect(second.body.items[0].publicId).toBe(b);
    expect(second.body.nextCursor).toEqual(expect.any(String));
    expect(c).toBeDefined();
  });

  it('shows no unpublished event and gives an empty page for no match', async () => {
    const mark = token();
    await published(mark, [{ start: '2037-01-01', isPublished: false }]);
    const none = await listCall({ q: mark });
    expect(none.status).toBe(200);
    expect(none.body).toEqual({ items: [], nextCursor: null });
  });

  it('refuses a cursor of the right shape with an impossible date before querying', async () => {
    const cursor = Buffer.from(
      JSON.stringify({ start: '2037-02-30', name: 'x', publicId: 'y' }),
    ).toString('base64url');
    const refused = await listCall({ cursor });
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({ code: 'invalid_cursor' });
  });

  it('breaks a tie of date and name by link id the way localeCompare does', async () => {
    const mark = token();
    const ids = await published(
      mark,
      Array.from({ length: 6 }, () => ({})),
    );
    const suffixes = ['aB1', 'Ab1', 'ab_1', 'AB-1', 'ab-1', 'a_b'];
    const prefix = randomUUID().replace(/-/g, '').slice(0, 6);
    const publicIds = suffixes.map((suffix) => `${prefix}${suffix}`);
    for (const [index, publicId] of publicIds.entries()) {
      await prisma.event.update({
        where: { publicId: ids[index] },
        data: { publicId, name: `${mark} tie` },
      });
    }
    const { ids: ordered } = await walk({ q: mark, limit: '4' });
    expect(ordered).toEqual([...publicIds].sort((a, b) => a.localeCompare(b)));
  });

  it('cuts the page size to the maximum and refuses a bad query', async () => {
    const page = await listCall({ limit: '100' });
    expect(page.status).toBe(200);
    expect(page.body.items.length).toBeLessThanOrEqual(48);

    const bad: Record<string, string>[] = [
      { cursor: 'nope' },
      { limit: '0' },
      { from: '2037-13-01' },
      { open: 'maybe' },
    ];
    for (const query of bad) {
      expect((await listCall(query)).status).toBe(400);
    }
  });
});

describe('public event page', () => {
  it('shows nothing of a draft, the same as an unknown link', async () => {
    const { ownerId, path } = await readyEvent();
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;

    const draft = await publicCall(publicId);
    const unknown = await publicCall('nonexistent12');
    expect(draft.status).toBe(404);
    expect(draft.body).toEqual(unknown.body);
    expect(JSON.stringify(draft.body)).not.toContain(BASICS.name);
    expect((await publicCall('x y/z')).status).toBe(404);
  });

  it('shows only the public content of an open event, without signing in', async () => {
    const { ownerId, path } = await readyEvent();
    await call(ownerId, 'POST', `${path}/open-registration`);
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;

    const response = await publicCall(publicId);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ...BASICS,
      terms: [
        {
          id: expect.any(String),
          label: FIRST.label,
          startDate: FIRST.startDate,
          endDate: FIRST.endDate,
          priceMinor: 0,
        },
      ],
      isPublished: false,
      conditions: '',
      questions: [],
      questionsVersion: expect.any(String),
      isGenderRequired: false,
    });
  });

  it('shows the participation terms of an open event (F07)', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    await call(ownerId, 'POST', `${path}/open-registration`);
    await prisma.event.update({
      where: { id: eventId },
      data: { conditions: 'Záloha do 7 dnů.' },
    });
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;

    const response = await publicCall(publicId);

    expect(response.body.conditions).toBe('Záloha do 7 dnů.');
  });

  it('does not show a closed event', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    await call(ownerId, 'POST', `${path}/open-registration`);
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;
    await prisma.event.update({
      where: { id: eventId },
      data: { status: 'closed' },
    });
    expect((await publicCall(publicId)).status).toBe(404);
  });
});

describe('change approval threshold (F35-1a)', () => {
  it('starts unset, keeps the saved value, accepts 0 and can be removed', async () => {
    const { ownerId, path } = await draftEvent();
    const url = `${path}/change-approval`;
    expect(
      (await call(ownerId, 'GET', path)).body.changeApprovalDays,
    ).toBeNull();

    expect((await call(ownerId, 'PUT', url, { days: 14 })).status).toBe(200);
    expect((await call(ownerId, 'GET', path)).body.changeApprovalDays).toBe(14);

    await call(ownerId, 'PUT', url, { days: 0 });
    expect((await call(ownerId, 'GET', path)).body.changeApprovalDays).toBe(0);

    await call(ownerId, 'PUT', url, { days: null });
    expect(
      (await call(ownerId, 'GET', path)).body.changeApprovalDays,
    ).toBeNull();
  });

  it.each([-1, 2.5, 'abc'])(
    'rejects %p and keeps the saved value',
    async (days) => {
      const { ownerId, path } = await draftEvent();
      const url = `${path}/change-approval`;
      await call(ownerId, 'PUT', url, { days: 7 });

      const attempt = await call(ownerId, 'PUT', url, { days });
      expect(attempt.status).toBe(400);
      expect(attempt.body.field).toBe('days');
      expect((await call(ownerId, 'GET', path)).body.changeApprovalDays).toBe(
        7,
      );
    },
  );

  it('does not change the setting of another event', async () => {
    const first = await draftEvent();
    const second = await draftEvent();
    await call(second.ownerId, 'PUT', `${second.path}/change-approval`, {
      days: 30,
    });

    await call(first.ownerId, 'PUT', `${first.path}/change-approval`, {
      days: 5,
    });
    await call(first.ownerId, 'PUT', `${first.path}/change-approval`, {
      days: -1,
    });

    expect(
      (await call(second.ownerId, 'GET', second.path)).body.changeApprovalDays,
    ).toBe(30);
  });

  describe('access', () => {
    const SAVED = 14;

    const savedEvent = async (): Promise<{
      ownerId: string;
      path: string;
      organizationId: string;
      eventId: string;
    }> => {
      const event = await draftEvent();
      await call(event.ownerId, 'PUT', `${event.path}/change-approval`, {
        days: SAVED,
      });
      const eventId = event.path.split('/').pop() as string;
      return { ...event, eventId };
    };

    const expectUntouched = async (event: {
      ownerId: string;
      path: string;
    }): Promise<void> =>
      expect(
        (await call(event.ownerId, 'GET', event.path)).body.changeApprovalDays,
      ).toBe(SAVED);

    it('hides the setting from another organizer and refuses their change', async () => {
      const event = await savedEvent();
      const stranger = await createOrganizer(prisma);

      expect((await call(stranger.id, 'GET', event.path)).status).toBe(404);
      for (const days of [3, null]) {
        const attempt = await call(
          stranger.id,
          'PUT',
          `${event.path}/change-approval`,
          { days },
        );
        expect(attempt.status).toBe(404);
      }
      await expectUntouched(event);
    });

    it("refuses a forged link that pairs the stranger's own organization with the foreign event", async () => {
      const event = await savedEvent();
      const stranger = await createOrganizer(prisma);
      const strangerOrganization = await createOrganization(prisma, {
        ownerId: stranger.id,
      });
      const forged = `organizations/${strangerOrganization.id}/events/${event.eventId}`;

      expect((await call(stranger.id, 'GET', forged)).status).toBe(404);
      expect(
        (
          await call(stranger.id, 'PUT', `${forged}/change-approval`, {
            days: 0,
          })
        ).status,
      ).toBe(404);
      await expectUntouched(event);
    });

    it('refuses a request without a signed-in user', async () => {
      const event = await savedEvent();
      const response = await fetch(`${baseUrl}/${event.path}/change-approval`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ days: 0 }),
      });
      expect(response.status).toBe(403);
      await expectUntouched(event);
    });
  });
});

describe('public presentation and catalog detail (F55)', () => {
  const PRESENTATION = {
    description: BASICS.description,
    conditions: 'Věk 11 až 15 let.\nZdravotní způsobilost.',
    contactName: 'Jana Nováková',
    contactEmail: 'tabor@example.test',
    contactPhone: '+420 604 123 456',
  };
  const PNG = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7,
  ]);

  const catalogCall = async (publicId: string): Promise<Call> => {
    const response = await fetch(
      `${baseUrl}/public/catalog/events/${publicId}`,
    );
    return { status: response.status, body: await response.json() };
  };

  const shareCall = (publicId: string): Promise<Response> =>
    fetch(`${baseUrl}/public/catalog/events/${publicId}/share`, {
      redirect: 'manual',
    });

  const upload = async (
    userId: string,
    path: string,
    bytes: Uint8Array,
  ): Promise<Call> => {
    const form = new FormData();
    form.append('file', new Blob([Buffer.from(bytes)]), 'photo.png');
    const response = await fetch(`${baseUrl}/${path}/photos`, {
      method: 'POST',
      headers: { 'x-test-user': userId },
      body: form,
    });
    return { status: response.status, body: await response.json() };
  };

  it('saves the conditions and public contact, also after opening', async () => {
    const { ownerId, path } = await readyEvent();
    await call(ownerId, 'POST', `${path}/open-registration`);

    const saved = await call(
      ownerId,
      'PUT',
      `${path}/presentation`,
      PRESENTATION,
    );
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({
      conditions: PRESENTATION.conditions,
      contact: {
        name: 'Jana Nováková',
        email: 'tabor@example.test',
        phone: '+420604123456',
      },
    });
    expect((await call(ownerId, 'GET', path)).body.contact.phone).toBe(
      '+420604123456',
    );

    const updatedDescription = await call(
      ownerId,
      'PUT',
      `${path}/presentation`,
      {
        ...PRESENTATION,
        description: 'Jiný popis',
      },
    );
    expect(updatedDescription.status).toBe(200);
    expect(updatedDescription.body).toMatchObject({
      description: 'Jiný popis',
    });
  });

  it('removes the public contact when it is left empty, and never invents one', async () => {
    const { ownerId, path } = await draftEvent();
    await call(ownerId, 'PUT', `${path}/presentation`, PRESENTATION);
    const cleared = await call(ownerId, 'PUT', `${path}/presentation`, {
      ...PRESENTATION,
      contactName: '',
      contactEmail: '',
      contactPhone: '',
    });
    expect(cleared.body.contact).toBeNull();
  });

  it('saves public contact fields independently and validates supplied values', async () => {
    const { ownerId, path } = await draftEvent();
    const publicId = (await call(ownerId, 'GET', path)).body.publicId as string;
    const phoneOnly = await call(ownerId, 'PUT', `${path}/presentation`, {
      ...PRESENTATION,
      contactName: '',
      contactEmail: '',
      contactPhone: '+420 604 123 456',
    });
    expect(phoneOnly.status).toBe(200);
    expect(phoneOnly.body.contact).toEqual({
      name: null,
      email: null,
      phone: '+420604123456',
    });
    await call(ownerId, 'PUT', `${path}/publication`, { isPublished: true });
    expect((await catalogCall(publicId)).body.contact).toEqual(
      phoneOnly.body.contact,
    );

    const nameOnly = await call(ownerId, 'PUT', `${path}/presentation`, {
      ...PRESENTATION,
      contactName: 'Jana Nováková',
      contactEmail: '',
      contactPhone: '',
    });
    expect(nameOnly.status).toBe(200);
    expect(nameOnly.body.contact).toEqual({
      name: 'Jana Nováková',
      email: null,
      phone: null,
    });
    expect((await catalogCall(publicId)).body.contact).toEqual(
      nameOnly.body.contact,
    );

    const badEmail = await call(ownerId, 'PUT', `${path}/presentation`, {
      ...PRESENTATION,
      contactName: '',
      contactEmail: 'neplatny-e-mail',
      contactPhone: '',
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.field).toBe('contactEmail');

    const badPhone = await call(ownerId, 'PUT', `${path}/presentation`, {
      ...PRESENTATION,
      contactName: '',
      contactEmail: '',
      contactPhone: '604123456',
    });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.field).toBe('contactPhone');
  });

  it('stores a public phone without requiring a name or e-mail in the database', async () => {
    const { path } = await draftEvent();
    const eventId = path.split('/').pop() as string;
    await prisma.event.update({
      where: { id: eventId },
      data: { contactPhone: '+420604123456' },
    });
    await expect(
      prisma.event.findUnique({
        where: { id: eventId },
        select: { contactName: true, contactEmail: true, contactPhone: true },
      }),
    ).resolves.toEqual({
      contactName: null,
      contactEmail: null,
      contactPhone: '+420604123456',
    });
  });

  it('shows a published event of any registration status with its presentation', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;
    await call(ownerId, 'PUT', `${path}/presentation`, PRESENTATION);
    const withPhoto = await upload(ownerId, path, PNG);
    expect(withPhoto.status).toBe(201);
    const photoId = withPhoto.body.photos[0].id as string;

    expect((await catalogCall(publicId)).status).toBe(404);
    await call(ownerId, 'PUT', `${path}/publication`, { isPublished: true });

    const draft = await catalogCall(publicId);
    expect(draft.status).toBe(200);
    expect(draft.body).toEqual({
      name: BASICS.name,
      organizationName: expect.any(String),
      description: BASICS.description,
      location: BASICS.location,
      conditions: PRESENTATION.conditions,
      contact: {
        name: 'Jana Nováková',
        email: 'tabor@example.test',
        phone: '+420604123456',
      },
      photos: [{ id: photoId }],
      registrationStatus: 'not-open',
      terms: [
        {
          id: expect.any(String),
          label: FIRST.label,
          startDate: FIRST.startDate,
          endDate: FIRST.endDate,
          priceMinor: 0,
        },
      ],
    });

    const sharePage = await shareCall(publicId);
    expect(sharePage.status).toBe(200);
    expect(sharePage.headers.get('content-type')).toContain('text/html');
    const shareHtml = await sharePage.text();
    expect(shareHtml).toContain(
      `<meta property="og:title" content="${BASICS.name}">`,
    );
    expect(shareHtml).toContain(
      `<meta property="og:url" content="http://app.test/e/${publicId}">`,
    );
    expect(shareHtml).toContain(
      `<meta property="og:image" content="http://api.test/api/public/catalog/events/${publicId}/photos/${photoId}">`,
    );
    expect(shareHtml).not.toContain(PRESENTATION.contactEmail);

    const photo = await fetch(
      `${baseUrl}/public/catalog/events/${publicId}/photos/${photoId}`,
    );
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(PNG);

    await call(ownerId, 'POST', `${path}/open-registration`);
    expect((await catalogCall(publicId)).body.registrationStatus).toBe('open');
    await prisma.event.update({
      where: { id: eventId },
      data: { status: 'closed' },
    });
    expect((await catalogCall(publicId)).body.registrationStatus).toBe(
      'closed',
    );

    await call(ownerId, 'PUT', `${path}/publication`, { isPublished: false });
    const withdrawn = await catalogCall(publicId);
    const unknown = await catalogCall('nonexistent12');
    expect(withdrawn.status).toBe(404);
    expect(withdrawn.body).toEqual(unknown.body);
    const unavailableShare = await shareCall(publicId);
    expect(unavailableShare.status).toBe(302);
    expect(unavailableShare.headers.get('location')).toBe(
      'http://app.test/events',
    );
    expect(
      (
        await fetch(
          `${baseUrl}/public/catalog/events/${publicId}/photos/${photoId}`,
        )
      ).status,
    ).toBe(404);
  });

  it('lists published events only and follows publication', async () => {
    const { ownerId, path, eventId } = await readyEvent();
    const publicId = (await call(ownerId, 'GET', path)).body.publicId;
    // The catalog is paged, so the event is found by a name no other has.
    const name = `Katalog ${randomUUID()}`;
    await prisma.event.update({ where: { id: eventId }, data: { name } });
    const listCall = async (): Promise<
      { publicId: string; [key: string]: unknown }[]
    > =>
      (
        (await (
          await fetch(
            `${baseUrl}/public/catalog/events?${new URLSearchParams({ q: name })}`,
          )
        ).json()) as { items: { publicId: string }[] }
      ).items;

    expect((await listCall()).map((item) => item.publicId)).not.toContain(
      publicId,
    );

    await call(ownerId, 'PUT', `${path}/publication`, { isPublished: true });
    const item = (await listCall()).find(
      (entry) => entry.publicId === publicId,
    );
    expect(item).toEqual({
      publicId,
      name,
      organizationName: expect.any(String),
      location: BASICS.location,
      coverPhotoId: null,
      registrationStatus: 'not-open',
      terms: [
        {
          id: expect.any(String),
          label: FIRST.label,
          startDate: FIRST.startDate,
          endDate: FIRST.endDate,
        },
      ],
    });

    await call(ownerId, 'POST', `${path}/open-registration`);
    expect(
      (await listCall()).find((entry) => entry.publicId === publicId)
        ?.registrationStatus,
    ).toBe('open');

    await call(ownerId, 'PUT', `${path}/publication`, { isPublished: false });
    expect((await listCall()).map((entry) => entry.publicId)).not.toContain(
      publicId,
    );
  });

  it('limits the photos, rejects other files and removes a photo', async () => {
    const { ownerId, path } = await draftEvent();
    expect(
      (await upload(ownerId, path, new TextEncoder().encode('<svg/>'))).body
        .code,
    ).toBe('photo_type');

    let photos: { id: string }[] = [];
    for (let index = 0; index < 4; index += 1) {
      photos = (await upload(ownerId, path, PNG)).body.photos;
    }
    expect(photos).toHaveLength(4);
    const fifth = await upload(ownerId, path, PNG);
    expect(fifth.status).toBe(409);
    expect(fifth.body.code).toBe('photo_limit');

    const removed = await call(
      ownerId,
      'DELETE',
      `${path}/photos/${photos[0]!.id}`,
    );
    expect(removed.body.photos).toEqual(photos.slice(1));
  });

  it('answers 404 to another organizer for the presentation and photos', async () => {
    const { ownerId, path } = await draftEvent();
    const photoId = (await upload(ownerId, path, PNG)).body.photos[0]
      .id as string;
    const stranger = await createOrganizer(prisma);

    expect(
      (await call(stranger.id, 'PUT', `${path}/presentation`, PRESENTATION))
        .status,
    ).toBe(404);
    expect((await upload(stranger.id, path, PNG)).status).toBe(404);
    expect(
      (await call(stranger.id, 'DELETE', `${path}/photos/${photoId}`)).status,
    ).toBe(404);
    const read = await fetch(`${baseUrl}/${path}/photos/${photoId}`, {
      headers: { 'x-test-user': stranger.id },
    });
    expect(read.status).toBe(404);
    expect((await call(ownerId, 'GET', path)).body.photos).toHaveLength(1);
  });
});

// #652, ADR-0016: Free creates three events over the organization's life.
describe('the Free limit of events', () => {
  const create = (
    ownerId: string,
    organizationId: string,
    submissionKey = randomUUID(),
    body: Record<string, unknown> = BASICS,
  ): Promise<Call> =>
    call(ownerId, 'POST', `organizations/${organizationId}/events`, {
      ...body,
      submissionKey,
    });

  const usedBy = (organizationId: string): Promise<number> =>
    prisma.freeEventUsage.count({ where: { organizationId } });

  const eventsOf = (organizationId: string): Promise<number> =>
    prisma.event.count({ where: { organizationId } });

  /** An organization of its own owner with `count` events created through the API. */
  const withEvents = async (
    count: number,
  ): Promise<{ ownerId: string; organizationId: string; ids: string[] }> => {
    const owner = await createOrganizer(prisma);
    const organization = await createOrganization(prisma, {
      ownerId: owner.id,
    });
    const ids: string[] = [];
    for (let index = 0; index < count; index++) {
      const created = await create(owner.id, organization.id);
      expect(created.status).toBe(201);
      ids.push(created.body.id);
    }
    return { ownerId: owner.id, organizationId: organization.id, ids };
  };

  const subscribe = (organizationId: string, startsAt: Date, endsAt: Date) =>
    prisma.organizationSubscription.create({
      data: { organizationId, plan: 'monthly', startsAt, endsAt },
    });

  it('creates three drafts and refuses the fourth with what is used', async () => {
    const { ownerId, organizationId } = await withEvents(3);

    const refused = await create(ownerId, organizationId);

    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({
      code: 'free_event_limit',
      limit: 'events',
      used: 3,
      allowed: 3,
    });
    expect(await eventsOf(organizationId)).toBe(3);
    expect(await usedBy(organizationId)).toBe(3);
  });

  it('keeps the count when an event is deleted and after a year', async () => {
    const { ownerId, organizationId, ids } = await withEvents(3);
    await prisma.event.delete({ where: { id: ids[0] } });
    await prisma.freeEventUsage.updateMany({
      where: { organizationId },
      data: { createdAt: new Date('2020-01-01T00:00:00Z') },
    });

    expect((await create(ownerId, organizationId)).status).toBe(403);
    expect(await usedBy(organizationId)).toBe(3);
    expect(
      await prisma.freeEventUsage.count({
        where: { organizationId, eventId: null },
      }),
    ).toBe(1);
  });

  it('counts an event once, at creation, not when it opens or is published', async () => {
    const { ownerId, path, organizationId } = await readyEvent();
    expect(await usedBy(organizationId)).toBe(1);

    expect(
      (await call(ownerId, 'POST', `${path}/open-registration`)).status,
    ).toBe(200);
    await call(ownerId, 'PUT', `${path}/publication`, { isPublished: true });
    await call(ownerId, 'PUT', path, BASICS);

    expect(await usedBy(organizationId)).toBe(1);
  });

  it('counts nothing for a create that fails', async () => {
    const { ownerId, organizationId } = await withEvents(2);

    const invalid = await create(ownerId, organizationId, randomUUID(), {
      ...BASICS,
      name: '   ',
    });

    expect(invalid.status).toBe(400);
    expect(await usedBy(organizationId)).toBe(2);
    expect((await create(ownerId, organizationId)).status).toBe(201);
  });

  it('answers a repeated request with the same event, counted once', async () => {
    const { ownerId, organizationId } = await withEvents(2);
    const key = randomUUID();

    const [first, second] = await Promise.all([
      create(ownerId, organizationId, key),
      create(ownerId, organizationId, key),
    ]);
    const third = await create(ownerId, organizationId, key);

    expect([first.status, second.status, third.status]).toEqual([
      201, 201, 201,
    ]);
    expect(new Set([first.body.id, second.body.id, third.body.id]).size).toBe(
      1,
    );
    expect(await eventsOf(organizationId)).toBe(3);
    expect(await usedBy(organizationId)).toBe(3);
  });

  it('refuses a key that created an event in another organization', async () => {
    const first = await withEvents(0);
    const other = await createOrganization(prisma, { ownerId: first.ownerId });
    const key = randomUUID();
    expect(
      (await create(first.ownerId, first.organizationId, key)).status,
    ).toBe(201);

    const reused = await create(first.ownerId, other.id, key);

    expect(reused.status).toBe(409);
    expect(reused.body.code).toBe('submission_key_reused');
    expect(await eventsOf(other.id)).toBe(0);
  });

  it('refuses one key sent at once to two organizations without an error', async () => {
    const first = await withEvents(0);
    const other = await createOrganization(prisma, { ownerId: first.ownerId });
    const key = randomUUID();

    const results = await Promise.all([
      create(first.ownerId, first.organizationId, key),
      create(first.ownerId, other.id, key),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(
      (await eventsOf(first.organizationId)) + (await eventsOf(other.id)),
    ).toBe(1);
  });

  it('lets only one of two concurrent creates take the last event', async () => {
    const { ownerId, organizationId } = await withEvents(2);

    const results = await Promise.all([
      create(ownerId, organizationId),
      create(ownerId, organizationId),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 403]);
    expect(await eventsOf(organizationId)).toBe(3);
    expect(await usedBy(organizationId)).toBe(3);
  });

  it('counts each organization on its own', async () => {
    const full = await withEvents(3);
    const other = await createOrganization(prisma, { ownerId: full.ownerId });

    expect((await create(full.ownerId, other.id)).status).toBe(201);
    expect((await create(full.ownerId, full.organizationId)).status).toBe(403);
  });

  it('does not limit or count events created with Premium, then counts again in Free', async () => {
    const { ownerId, organizationId } = await withEvents(2);
    const now = Date.now();
    const period = await subscribe(
      organizationId,
      new Date(now - 60_000),
      new Date(now + 60 * 60_000),
    );

    for (let index = 0; index < 3; index++) {
      expect((await create(ownerId, organizationId)).status).toBe(201);
    }
    expect(await usedBy(organizationId)).toBe(2);

    await prisma.organizationSubscription.update({
      where: { id: period.id },
      data: { endsAt: new Date(Date.now() - 1) },
    });
    expect((await create(ownerId, organizationId)).status).toBe(201);
    expect((await create(ownerId, organizationId)).status).toBe(403);
    expect(await eventsOf(organizationId)).toBe(6);
  });

  it('back in Free after a changed plan, counts only Free events, deleted ones included', async () => {
    const { ownerId, organizationId, ids } = await withEvents(2);
    await prisma.event.delete({ where: { id: ids[0] } });
    const now = Date.now();
    await subscribe(
      organizationId,
      new Date(now - 60 * 60_000),
      new Date(now - 30 * 60_000),
    );
    const changed = await prisma.organizationSubscription.create({
      data: {
        organizationId,
        plan: 'yearly',
        startsAt: new Date(now - 30 * 60_000),
        endsAt: new Date(now + 60 * 60_000),
      },
    });
    for (let index = 0; index < 2; index++) {
      expect((await create(ownerId, organizationId)).status).toBe(201);
    }

    await prisma.organizationSubscription.update({
      where: { id: changed.id },
      data: { endsAt: new Date(Date.now() - 1) },
    });

    expect((await create(ownerId, organizationId)).status).toBe(201);
    const refused = await create(ownerId, organizationId);
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ used: 3, allowed: 3 });
    expect(await eventsOf(organizationId)).toBe(4);
  });
});
