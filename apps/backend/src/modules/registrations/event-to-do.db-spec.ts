import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EventToDoController } from '@/modules/registrations/controllers/event-to-do.controller';
import { EventToDoRepository } from '@/modules/registrations/repositories/event-to-do.repository';
import { EventToDoService } from '@/modules/registrations/services/event-to-do.service';
import {
  createEvent,
  createOrganization,
  createOrganizer,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// F36 through the HTTP API against a real database: what waits for the
// organizer on one event (requests, evaluation, rooms) and its scope. Only the BetterAuth session is
// replaced: the `x-test-user` header names the caller.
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
    controllers: [EventToDoController],
    providers: [EventToDoService, EventToDoRepository],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

afterAll(() => app.close());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Call = { status: number; body: any };

const get = async (userId: string | null, path: string): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    headers: userId ? { 'x-test-user': userId } : {},
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const T1 = {
  startDate: '2027-07-01',
  endDate: '2027-07-07',
  label: 'T1',
  priceMinor: 100_000,
};
const T2 = {
  ...T1,
  startDate: '2027-08-01',
  endDate: '2027-08-07',
  label: 'T2',
};

const pathOf = (organizationId: string, eventId: string): string =>
  `organizations/${organizationId}/events/${eventId}/to-do`;

describe('what waits on an event (F36)', () => {
  it('counts the requests, the evaluation and the confirmed without a saved room per term', async () => {
    const organization = await createOrganization(prisma);
    const ownerId = organization.ownerId;
    const { event, terms, rooms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1, T2],
      rooms: [{ baseBeds: 4, termIndexes: [0, 1] }],
    });
    // Anna: confirmed on both terms, a saved room only on T1.
    const anna = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'confirmed' },
        { term: terms[1], status: 'confirmed' },
      ],
    });
    const eva = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'pending' },
        { term: terms[1], status: 'waitlisted' },
      ],
    });
    await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'cancelled' }],
    });
    await prisma.roomPlacement.create({
      data: {
        registrationId: anna.id,
        termId: terms[0].id,
        eventId: event.id,
        roomId: rooms[0].id,
        placedById: ownerId,
      },
    });
    await prisma.registrationChange.create({
      data: {
        registrationId: eva.id,
        eventId: event.id,
        status: 'pending',
        proposal: { moves: [], cancelledTermIds: [] },
        summary: {},
      },
    });

    const result = await get(ownerId, pathOf(organization.id, event.id));

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      pendingRequestCount: 1,
      failedEmails: { total: 0, registrations: [] },
      terms: [
        { termId: terms[0].id, label: 'T1', pending: 1, unplaced: 0 },
        { termId: terms[1].id, label: 'T2', pending: 0, unplaced: 1 },
      ],
    });
  });

  it('has nothing for an event without registrations', async () => {
    const organization = await createOrganization(prisma);
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1],
    });

    const result = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );

    expect(result.body).toEqual({
      pendingRequestCount: 0,
      failedEmails: { total: 0, registrations: [] },
      terms: [{ termId: terms[0].id, label: 'T1', pending: 0, unplaced: 0 }],
    });
  });

  it('hides a foreign event as a missing one', async () => {
    const organization = await createOrganization(prisma);
    const { event } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1],
    });
    const stranger = await createOrganizer(prisma);

    expect(
      (await get(stranger.id, pathOf(organization.id, event.id))).status,
    ).toBe(404);
  });
});

describe('failed e-mails', () => {
  const setup = async () => {
    const organization = await createOrganization(prisma);
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1],
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    return { organization, event, registration };
  };

  const delivery = (
    registrationId: string,
    status: 'accepted' | 'failed' | 'pending',
    createdAt = new Date(),
  ) =>
    prisma.emailDelivery.create({
      data: {
        type: 'participant_update',
        status,
        recipientEmail: 'x@example.test',
        registrationId,
        errorCode: status === 'failed' ? 'recipient_rejected' : null,
        errorMessage: status === 'failed' ? 'secret provider text' : null,
        createdAt,
      },
    });

  it('lists the registrations whose message failed, without any provider text', async () => {
    const { organization, event, registration } = await setup();
    await delivery(registration.id, 'failed');
    await delivery(registration.id, 'failed');

    const result = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );

    expect(result.body.failedEmails).toEqual({
      total: 1,
      registrations: [
        {
          registrationId: registration.id,
          firstName: registration.firstName,
          lastName: registration.lastName,
          failedCount: 2,
        },
      ],
    });
    expect(JSON.stringify(result.body)).not.toContain('secret');
  });

  it('shows no task while nothing has failed', async () => {
    const { organization, event, registration } = await setup();
    await delivery(registration.id, 'pending');
    await delivery(registration.id, 'accepted');

    const result = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );

    expect(result.body.failedEmails).toEqual({ total: 0, registrations: [] });
  });

  it('keeps a failure listed when an unrelated message of the same type is accepted later', async () => {
    const { organization, event, registration } = await setup();
    await delivery(registration.id, 'failed', new Date(Date.now() - 60_000));
    await delivery(registration.id, 'accepted');

    const result = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );

    expect(result.body.failedEmails.total).toBe(1);
    expect(result.body.failedEmails.registrations[0]).toMatchObject({
      registrationId: registration.id,
      failedCount: 1,
    });
  });

  it('never counts the failures of another event', async () => {
    const mine = await setup();
    const other = await setup();
    await delivery(other.registration.id, 'failed');

    const result = await get(
      mine.organization.ownerId,
      pathOf(mine.organization.id, mine.event.id),
    );

    expect(result.body.failedEmails.total).toBe(0);
  });
});
