import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Registration } from '@/generated/prisma/client';
import { termOrder } from '@/modules/accommodation/domain/term-order';
import { AccommodationEvaluationRepository } from '@/modules/accommodation/repositories/accommodation-evaluation.repository';
import { ParticipantRegistrationsController } from '@/modules/registrations/controllers/participant-registrations.controller';
import { RegistrationChangesController } from '@/modules/registrations/controllers/registration-changes.controller';
import { ChangeApprovalsRepository } from '@/modules/registrations/repositories/change-approvals.repository';
import { OrganizerChangesRepository } from '@/modules/registrations/repositories/organizer-changes.repository';
import { ParticipantChangesRepository } from '@/modules/registrations/repositories/participant-changes.repository';
import { ParticipantRegistrationsRepository } from '@/modules/registrations/repositories/participant-registrations.repository';
import { RoommateWishesRepository } from '@/modules/registrations/repositories/roommate-wishes.repository';
import { ChangeApprovalsService } from '@/modules/registrations/services/change-approvals.service';
import { OrganizerChangesService } from '@/modules/registrations/services/organizer-changes.service';
import { ParticipantChangesService } from '@/modules/registrations/services/participant-changes.service';
import { ParticipantRegistrationsService } from '@/modules/registrations/services/participant-registrations.service';
import { Mailbox, updateProviders } from '@/testing/confirmation-mail';
import {
  CreatedEvent,
  createEvent,
  createOrganization,
  createRegistration,
} from '@/testing/factories';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// react-email's renderer cannot load under jest (see `render-markup.ts`).
jest.mock('@/core/email/render', () => ({
  renderEmail: (_template: unknown, props: object): Promise<string> =>
    Promise.resolve(JSON.stringify(props)),
}));

// F10-1 through the HTTP API against a real database: the organizer edits a
// registration and its terms for the participant, at once and without
// approval, while the waitlist order follows the moment each term was added.
// `x-test-account` names the participant and `x-test-user` the organizer.
// Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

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

jest.mock(
  '@/modules/participant-access/guards/participant-session.guard',
  () => ({
    ParticipantSessionGuard: class {
      canActivate(context: {
        switchToHttp: () => {
          getRequest: () => {
            headers: Record<string, unknown>;
            participant?: { accountId: string; email: string };
          };
        };
      }): boolean {
        const request = context.switchToHttp().getRequest();
        const id = request.headers['x-test-account'];
        if (typeof id !== 'string') return false;
        request.participant = { accountId: id, email: 'x@example.test' };
        return true;
      }
    },
    CurrentParticipant: jest
      .requireActual<typeof import('@nestjs/common')>('@nestjs/common')
      .createParamDecorator(
        (_data: unknown, context: ExecutionContext) =>
          context.switchToHttp().getRequest<{ participant?: unknown }>()
            .participant,
      ),
  }),
);

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [
      ParticipantRegistrationsController,
      RegistrationChangesController,
    ],
    providers: [
      ParticipantRegistrationsService,
      ParticipantRegistrationsRepository,
      ParticipantChangesService,
      ParticipantChangesRepository,
      OrganizerChangesService,
      OrganizerChangesRepository,
      ChangeApprovalsService,
      ChangeApprovalsRepository,
      RoommateWishesRepository,
      ...updateProviders(new Mailbox()),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

afterAll(() => app.close());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Call = { status: number; body: any };

const call = async (
  method: 'GET' | 'POST',
  path: string,
  who: { account?: string; user?: string },
  body?: unknown,
): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(who.account ? { 'x-test-account': who.account } : {}),
      ...(who.user ? { 'x-test-user': who.user } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const inDays = (days: number): string =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const term = (label: string, days: number, priceMinor = 240_000) => ({
  label,
  startDate: inDays(days),
  endDate: inDays(days + 2),
  priceMinor,
});

type Fixture = CreatedEvent & { ownerId: string; organizationId: string };

/** Terms: [0] +5 days, [1] +60, [2] +90; a change of [0] needs approval with 14 days. */
const setup = async (approvalDays: number | null = 14): Promise<Fixture> => {
  const organization = await createOrganization(prisma);
  const created = await createEvent(prisma, {
    organizationId: organization.id,
    terms: [
      term('Turnus 1', 5),
      term('Turnus 2', 60),
      term('Turnus 3', 90, 290_000),
    ],
    rooms: [{ baseBeds: 5, termIndexes: [0, 1, 2] }],
  });
  await prisma.event.update({
    where: { id: created.event.id },
    data: { changeApprovalDays: approvalDays },
  });
  return {
    ...created,
    ownerId: organization.ownerId,
    organizationId: organization.id,
  };
};

/** Registered for the terms at `receivedAt`, which is also when they were queued. */
const register = async (
  fixture: Fixture,
  terms: Record<number, 'confirmed' | 'waitlisted' | 'pending' | 'cancelled'>,
  receivedAt?: Date,
): Promise<Registration> => {
  const registration = await createRegistration(prisma, {
    event: fixture.event,
    terms: Object.entries(terms).map(([index, status]) => ({
      term: fixture.terms[Number(index)],
      status,
    })),
  });
  if (!receivedAt) return registration;
  await prisma.registrationTerm.updateMany({
    where: { registrationId: registration.id },
    data: { queuedAt: receivedAt },
  });
  return prisma.registration.update({
    where: { id: registration.id },
    data: { receivedAt },
  });
};

const managed = (fixture: Fixture, registration: Registration): string =>
  `organizations/${fixture.organizationId}/events/${fixture.event.id}/registrations/${registration.id}/changes`;

/** Reviews and saves the way the organizer's form does. */
const organizerChange = async (
  fixture: Fixture,
  registration: Registration,
  proposal: Record<string, unknown>,
  user = fixture.ownerId,
): Promise<{ preview: Call; result: Call }> => {
  const full = { moves: [], cancelledTermIds: [], ...proposal };
  const preview = await call(
    'POST',
    `${managed(fixture, registration)}/preview`,
    { user },
    full,
  );
  const result = await call(
    'POST',
    managed(fixture, registration),
    { user },
    {
      ...full,
      expectedVersion: preview.body?.version ?? 0,
    },
  );
  return { preview, result };
};

/** The participant's own change, the way their form submits it. */
const participantChange = async (
  registration: Registration,
  proposal: Record<string, unknown>,
): Promise<Call> => {
  const who = { account: registration.participantAccountId };
  const base = `participant/registrations/${registration.id}/changes`;
  const full = { moves: [], cancelledTermIds: [], ...proposal };
  const preview = await call('POST', `${base}/preview`, who, full);
  expect(preview.status).toBe(200);
  return call('POST', base, who, {
    ...full,
    expectedVersion: preview.body.version,
    expectsApproval: preview.body.requiresApproval,
  });
};

/** The waitlist order of a term, highest priority first, as the evaluation reads it. */
const queue = async (fixture: Fixture, index: number): Promise<string[]> => {
  const data = await new AccommodationEvaluationRepository(prisma).findTerm(
    fixture.event.id,
    fixture.terms[index].id,
  );
  if (!data) throw new Error('term not found');
  return termOrder(
    data.participants.filter((participant) => !participant.isConfirmed),
    data.storedOrder,
  );
};

const statuses = async (registration: Registration) =>
  Object.fromEntries(
    (
      await prisma.registrationTerm.findMany({
        where: { registrationId: registration.id },
        select: { termId: true, status: true },
      })
    ).map((row) => [row.termId, row.status]),
  );

const JUNE_1 = new Date('2026-06-01T10:00:00Z');
const JUNE_10 = new Date('2026-06-10T10:00:00Z');

describe('the organizer edits a registration', () => {
  it('changes data and terms at once, inside the approval threshold, without confirming', async () => {
    const fixture = await setup(14);
    const registration = await register(fixture, { 0: 'confirmed' });

    const { preview, result } = await organizerChange(fixture, registration, {
      phone: '+420731987654',
      cancelledTermIds: [fixture.terms[0].id],
      addedTermIds: [fixture.terms[1].id],
    });

    expect(preview.status).toBe(200);
    expect(preview.body.requiresApproval).toBe(false);
    expect(preview.body.summary.proposed.dueMinor).toBe(0);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      status: 'applied',
      author: { role: 'organizer' },
    });
    expect(await statuses(registration)).toEqual({
      [fixture.terms[0].id]: 'cancelled',
      [fixture.terms[1].id]: 'pending',
    });
    const row = await prisma.registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    expect(row).toMatchObject({ phone: '+420731987654', version: 1 });
    // The confirmed place is released together with its room.
    expect(
      await prisma.roomPlacement.count({
        where: { registrationId: registration.id },
      }),
    ).toBe(0);
  });

  it('records the author: named for the organizer, a role for the participant', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'confirmed' });
    await organizerChange(fixture, registration, { firstName: 'Jana' });

    const managedList = await call('GET', managed(fixture, registration), {
      user: fixture.ownerId,
    });
    const ownList = await call(
      'GET',
      `participant/registrations/${registration.id}/changes`,
      { account: registration.participantAccountId },
    );

    const owner = await prisma.user.findUniqueOrThrow({
      where: { id: fixture.ownerId },
    });
    expect(managedList.body.changes[0]).toMatchObject({
      author: { role: 'organizer', name: owner.name },
      summary: {
        values: [
          expect.objectContaining({ field: 'firstName', proposed: 'Jana' }),
        ],
      },
    });
    expect(ownList.body.changes[0].author).toEqual({
      role: 'organizer',
      name: null,
    });
  });

  it('keeps the e-mail read-only', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'confirmed' });

    const { result } = await organizerChange(fixture, registration, {
      email: 'jina@example.test',
    });

    expect(result.status).toBe(400);
    expect(
      (
        await prisma.registration.findUniqueOrThrow({
          where: { id: registration.id },
        })
      ).email,
    ).toBe(registration.email);
  });
});

describe('the waitlist order of an added term', () => {
  it.each([
    ['the organizer', 'organizer'],
    ['the participant', 'participant'],
  ] as const)(
    'counts from the moment %s adds it, not from the registration',
    async (_who, by) => {
      const fixture = await setup(null);
      // Registered on 1 June for Turnus 1; someone else queued on 10 June for Turnus 2.
      const early = await register(fixture, { 0: 'waitlisted' }, JUNE_1);
      const queued = await register(fixture, { 1: 'waitlisted' }, JUNE_10);

      const proposal = { addedTermIds: [fixture.terms[1].id] };
      if (by === 'organizer') {
        expect(
          (await organizerChange(fixture, early, proposal)).result.status,
        ).toBe(200);
      } else {
        expect((await participantChange(early, proposal)).status).toBe(200);
      }

      expect(await queue(fixture, 1)).toEqual([queued.id, early.id]);
      // The term the registration already had keeps its moment.
      const kept = await prisma.registrationTerm.findUniqueOrThrow({
        where: {
          registrationId_termId: {
            registrationId: early.id,
            termId: fixture.terms[0].id,
          },
        },
      });
      expect(kept.queuedAt).toEqual(JUNE_1);
    },
  );

  it('is not changed by a correction of the data', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'waitlisted' }, JUNE_1);

    await organizerChange(fixture, registration, { lastName: 'Nová' });

    const row = await prisma.registrationTerm.findFirstOrThrow({
      where: { registrationId: registration.id },
    });
    expect(row.queuedAt).toEqual(JUNE_1);
  });
});

describe('a registration with every term cancelled', () => {
  it('gets a term back from the organizer as new interest, without its old place', async () => {
    const fixture = await setup(null);
    const returning = await register(fixture, { 1: 'cancelled' }, JUNE_1);
    const other = await register(fixture, { 1: 'waitlisted' }, JUNE_10);
    // A manual order kept from before the cancellation (F39-1).
    await prisma.accommodationTermOrder.create({
      data: {
        termId: fixture.terms[1].id,
        eventId: fixture.event.id,
        registrationIds: [returning.id, other.id],
      },
    });

    const { result } = await organizerChange(fixture, returning, {
      addedTermIds: [fixture.terms[1].id],
    });

    expect(result.status).toBe(200);
    expect(result.body.registrationId).toBe(returning.id);
    expect(await statuses(returning)).toEqual({
      [fixture.terms[1].id]: 'pending',
    });
    expect(await queue(fixture, 1)).toEqual([other.id, returning.id]);
    expect(
      (
        await prisma.accommodationTermOrder.findUniqueOrThrow({
          where: { termId: fixture.terms[1].id },
        })
      ).registrationIds,
    ).toEqual([other.id]);
  });

  it('has its data corrected while every term stays cancelled', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'cancelled' });

    const { result } = await organizerChange(fixture, registration, {
      phone: '+420 (731) 987-654',
    });

    expect(result.status).toBe(200);
    expect(result.body.kinds).toEqual(['data']);
    expect(await statuses(registration)).toEqual({
      [fixture.terms[1].id]: 'cancelled',
    });
    expect(
      (
        await prisma.registration.findUniqueOrThrow({
          where: { id: registration.id },
        })
      ).phone,
    ).toBe('+420731987654');
  });

  it('is not reopened by the participant', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'cancelled' });

    const preview = await call(
      'POST',
      `participant/registrations/${registration.id}/changes/preview`,
      { account: registration.participantAccountId },
      {
        moves: [],
        cancelledTermIds: [],
        addedTermIds: [fixture.terms[2].id],
      },
    );

    expect(preview.status).toBe(400);
    expect(preview.body.code).toBe('registration_cancelled');
  });
});

describe('missing required answers', () => {
  const genderEvent = async (): Promise<Fixture> => {
    const fixture = await setup(null);
    await prisma.accommodationRules.create({
      data: { eventId: fixture.event.id, hardAttribute: 'gender' },
    });
    return fixture;
  };

  it('do not hold back a cancellation alone', async () => {
    const fixture = await genderEvent();
    const registration = await register(fixture, {
      1: 'confirmed',
      2: 'waitlisted',
    });

    const { result } = await organizerChange(fixture, registration, {
      cancelledTermIds: [fixture.terms[1].id, fixture.terms[2].id],
    });

    expect(result.status).toBe(200);
    expect(result.body.kinds).toEqual(['cancel_all']);
  });

  it('do not hold back a correction of the data', async () => {
    const fixture = await genderEvent();
    const registration = await register(fixture, { 1: 'confirmed' });

    const { result } = await organizerChange(fixture, registration, {
      phone: '+420731987654',
    });

    expect(result.status).toBe(200);
    expect(result.body.kinds).toEqual(['data']);
  });

  it('are asked for when a term is added or replaced', async () => {
    const fixture = await genderEvent();
    const registration = await register(fixture, { 1: 'confirmed' });

    const { preview, result } = await organizerChange(fixture, registration, {
      cancelledTermIds: [fixture.terms[1].id],
      addedTermIds: [fixture.terms[2].id],
    });

    expect(preview.body.code).toBe('gender_required');
    expect(result.status).toBe(400);
    expect(await statuses(registration)).toEqual({
      [fixture.terms[1].id]: 'confirmed',
    });
  });
});

describe('refusals', () => {
  it('waits for a pending request of the participant', async () => {
    const fixture = await setup(14);
    const registration = await register(fixture, { 0: 'confirmed' });
    const request = await participantChange(registration, {
      cancelledTermIds: [fixture.terms[0].id],
    });
    expect(request.body.outcome).toBe('requested');

    const { preview, result } = await organizerChange(fixture, registration, {
      phone: '+420731987654',
    });

    expect(preview.status).toBe(409);
    expect(result.status).toBe(409);
    expect(result.body.code).toBe('change_pending');
  });

  it('refuses a change prepared on an older version, leaving nothing half done', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'confirmed' });
    await participantChange(registration, { phone: '+420731987654' });

    const stale = await call(
      'POST',
      managed(fixture, registration),
      { user: fixture.ownerId },
      {
        moves: [],
        cancelledTermIds: [fixture.terms[1].id],
        addedTermIds: [fixture.terms[2].id],
        expectedVersion: 0,
      },
    );

    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('registration_stale');
    expect(await statuses(registration)).toEqual({
      [fixture.terms[1].id]: 'confirmed',
    });
  });

  it('reaches no registration of another organizer or event, nor without a session', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture, { 1: 'confirmed' });
    const stranger = await setup(null);
    const body = {
      moves: [],
      cancelledTermIds: [fixture.terms[1].id],
      expectedVersion: 0,
    };

    const asStranger = await call(
      'POST',
      managed(fixture, registration),
      { user: stranger.ownerId },
      body,
    );
    const otherEvent = await call(
      'POST',
      managed(stranger, registration),
      { user: stranger.ownerId },
      body,
    );
    const anonymous = await call(
      'POST',
      managed(fixture, registration),
      {},
      body,
    );

    expect([asStranger.status, otherEvent.status, anonymous.status]).toEqual([
      404, 404, 403,
    ]);
    expect(await statuses(registration)).toEqual({
      [fixture.terms[1].id]: 'confirmed',
    });
  });
});

describe('the edit form', () => {
  it('offers every term of the event and what a change must answer', async () => {
    const fixture = await setup(null);
    await prisma.accommodationRules.create({
      data: { eventId: fixture.event.id, hardAttribute: 'gender' },
    });
    const registration = await register(fixture, { 1: 'confirmed' });
    const path = `organizations/${fixture.organizationId}/events/${fixture.event.id}/registrations/${registration.id}/change-form`;

    const form = await call('GET', path, { user: fixture.ownerId });
    const stranger = await setup(null);
    const foreign = await call('GET', path, { user: stranger.ownerId });

    expect(form.status).toBe(200);
    expect(
      form.body.availableTerms.map((term: { label: string }) => term.label),
    ).toEqual(['Turnus 1', 'Turnus 2', 'Turnus 3']);
    expect(form.body).toMatchObject({
      isGenderRequired: true,
      questions: [],
      answers: [],
      missingAnswers: [],
    });
    expect(typeof form.body.questionsVersion).toBe('string');
    expect(foreign.status).toBe(404);
  });
});
