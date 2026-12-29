import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { TransportController } from '@/modules/registrations/controllers/transport.controller';
import { TransportRepository } from '@/modules/registrations/repositories/transport.repository';
import { TransportService } from '@/modules/registrations/services/transport.service';
import {
  createEvent,
  createOrganization,
  createOrganizer,
  createRegistration,
  subscribePremium,
} from '@/testing/factories';
import { ENTITLEMENT_PROVIDERS } from '@/testing/plans';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// S5-03 through the HTTP API against a real database: the journeys of one
// event per term and direction, and its scope. Only the BetterAuth session is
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
    controllers: [TransportController],
    providers: [
      TransportService,
      TransportRepository,
      ...ENTITLEMENT_PROVIDERS,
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

const get = async (userId: string | null, path: string): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    headers: userId ? { 'x-test-user': userId } : {},
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const term = (label: string, startDate: string, endDate: string) => ({
  label,
  startDate,
  endDate,
  priceMinor: 100_000,
});

const pathOf = (organizationId: string, eventId: string): string =>
  `organizations/${organizationId}/events/${eventId}/transport`;

describe('the journeys of an event (S5-03)', () => {
  it('joins following terms into one stay and keeps a separate stay apart', async () => {
    const organization = await createOrganization(prisma);
    await subscribePremium(prisma, organization.id);
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [
        term('T1', '2027-07-01', '2027-07-07'),
        term('T2', '2027-07-08', '2027-07-14'),
        term('T3', '2027-07-16', '2027-07-22'),
      ],
    });
    // Anna stays T1–T2 by the shared transport; Petr has T1 and T3 apart,
    // going there together and back by himself; Eva only waits.
    const anna = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'confirmed' },
        { term: terms[1], status: 'confirmed' },
      ],
      needs: { transportThereNote: 'Nastupuje v Brně' },
    });
    const petr = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'confirmed' },
        { term: terms[2], status: 'confirmed' },
      ],
      needs: { transportBack: 'own', health: 'Astma' },
    });
    await createRegistration(prisma, {
      event,
      terms: [{ term: terms[1], status: 'pending' }],
    });

    const result = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );

    expect(result.status).toBe(200);
    const [t1, t2, t3] = result.body.terms;
    const sum = (trip: { own: number; shared: number; unanswered: number }) => [
      trip.own,
      trip.shared,
      trip.unanswered,
    ];
    expect([sum(t1.there), sum(t1.back)]).toEqual([
      [0, 2, 0],
      [1, 0, 0],
    ]);
    // Anna continues into T2: neither a departure from T1 nor a new arrival.
    expect([sum(t2.there), sum(t2.back)]).toEqual([
      [0, 0, 0],
      [0, 1, 0],
    ]);
    expect([sum(t3.there), sum(t3.back)]).toEqual([
      [0, 1, 0],
      [1, 0, 0],
    ]);
    expect(t1.there.date).toBe('2027-07-01');
    expect(t2.back.date).toBe('2027-07-14');
    expect(t1.there.travellers).toEqual(
      expect.arrayContaining([
        {
          registrationId: anna.id,
          firstName: anna.firstName,
          lastName: anna.lastName,
          phone: anna.phone,
          note: 'Nastupuje v Brně',
        },
        expect.objectContaining({ registrationId: petr.id, note: '' }),
      ]),
    );
    // Contact and notes only: never payments or health.
    expect(JSON.stringify(result.body)).not.toContain('Astma');
  });

  it('hides a foreign event as a missing one', async () => {
    const organization = await createOrganization(prisma);
    const { event } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [term('T1', '2027-07-01', '2027-07-07')],
    });
    const stranger = await createOrganizer(prisma);

    expect(
      (await get(stranger.id, pathOf(organization.id, event.id))).status,
    ).toBe(404);
  });

  it('needs Premium: Free gets premium_required, a foreign event stays missing', async () => {
    const organization = await createOrganization(prisma);
    const { event } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [term('T1', '2027-07-01', '2027-07-07')],
    });
    const other = await createOrganization(prisma);
    await subscribePremium(prisma, other.id);

    const free = await get(
      organization.ownerId,
      pathOf(organization.id, event.id),
    );
    expect(free.status).toBe(403);
    expect(free.body).toMatchObject({
      code: 'premium_required',
      feature: 'transport_lists',
    });
    expect(
      (await get(other.ownerId, pathOf(organization.id, event.id))).status,
    ).toBe(404);
  });
});
