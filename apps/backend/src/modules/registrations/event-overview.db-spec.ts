import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EventOverviewController } from '@/modules/registrations/controllers/event-overview.controller';
import { EventOverviewRepository } from '@/modules/registrations/repositories/event-overview.repository';
import { EventOverviewService } from '@/modules/registrations/services/event-overview.service';
import {
  createEvent,
  createOrganization,
  createOrganizer,
  createPayment,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// F36 through the HTTP API against a real database: the overview of one event
// (registrations, accommodation, payments, requests) and its scope. Only the BetterAuth session is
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
    controllers: [EventOverviewController],
    providers: [EventOverviewService, EventOverviewRepository],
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
  `organizations/${organizationId}/events/${eventId}/overview`;

describe('the overview of an event (F36)', () => {
  it('counts people, participations per term, saved rooms, money and requests', async () => {
    const organization = await createOrganization(prisma);
    const ownerId = organization.ownerId;
    const { event, terms, rooms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1, T2],
      rooms: [
        { baseBeds: 4, extraBeds: 1, termIndexes: [0, 1] },
        { baseBeds: 2, termIndexes: [0] },
      ],
    });
    // Anna: confirmed on both terms, a saved room only on T1, owes everything.
    const anna = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'confirmed' },
        { term: terms[1], status: 'confirmed' },
      ],
    });
    // Petr: confirmed on T1 and overpaid.
    const petr = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    const eva = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'pending' },
        { term: terms[1], status: 'waitlisted' },
      ],
    });
    // Fully cancelled, with a payment: received, but not a person.
    const gone = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'cancelled' }],
    });
    for (const [registration, amountMinor] of [
      [petr, 150_000],
      [gone, 200_000],
    ] as const) {
      await createPayment(prisma, {
        registration,
        recordedById: ownerId,
        amountMinor,
        receivedOn: '2026-10-01',
      });
    }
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
      peopleCount: 3,
      confirmedTotal: 3,
      pendingTotal: 1,
      waitlistedTotal: 1,
      terms: [
        {
          termId: terms[0].id,
          label: 'T1',
          startDate: '2027-07-01',
          endDate: '2027-07-07',
          confirmed: 2,
          pending: 1,
          waitlisted: 0,
          baseBeds: 6,
          extraBeds: 1,
          placed: 1,
          unplaced: 1,
        },
        {
          termId: terms[1].id,
          label: 'T2',
          startDate: '2027-08-01',
          endDate: '2027-08-07',
          confirmed: 1,
          pending: 0,
          waitlisted: 1,
          baseBeds: 4,
          extraBeds: 1,
          placed: 0,
          unplaced: 1,
        },
      ],
      payments: {
        receivedMinor: 350_000,
        debtMinor: 200_000,
        paidCount: 1,
        partialCount: 0,
        unpaidCount: 1,
      },
      pendingRequestCount: 1,
    });
  });

  it('shows zeros for an event without registrations', async () => {
    const organization = await createOrganization(prisma);
    const { event } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1],
    });

    const result = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      peopleCount: 0,
      payments: { receivedMinor: 0, debtMinor: 0 },
      pendingRequestCount: 0,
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
