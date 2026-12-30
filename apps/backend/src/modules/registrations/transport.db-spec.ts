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
          isBoarded: false,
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

const put = async (
  userId: string | null,
  path: string,
  body: unknown,
): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      ...(userId ? { 'x-test-user': userId } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const boardingPath = (
  organizationId: string,
  eventId: string,
  termId: string,
  direction: string,
  registrationId: string,
): string =>
  `${pathOf(organizationId, eventId)}/terms/${termId}/${direction}/travellers/${registrationId}/boarding`;

describe('the boarding checklist (S6-02)', () => {
  // Two terms one after the other with a free day between: two stays.
  const setUp = async () => {
    const organization = await createOrganization(prisma);
    await subscribePremium(prisma, organization.id);
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [
        term('T1', '2027-07-01', '2027-07-07'),
        term('T2', '2027-07-09', '2027-07-14'),
      ],
    });
    const anna = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'confirmed' },
        { term: terms[1], status: 'confirmed' },
      ],
    });
    const petr = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    const ownerId = organization.ownerId;
    const board = (
      registrationId: string,
      termId: string,
      direction: 'there' | 'back',
      date: string,
      isBoarded = true,
      userId: string = ownerId,
    ) =>
      put(
        userId,
        boardingPath(
          organization.id,
          event.id,
          termId,
          direction,
          registrationId,
        ),
        { date, isBoarded },
      );
    const read = async () =>
      (await get(ownerId, pathOf(organization.id, event.id))).body.terms;
    const boardedOn = (trip: {
      travellers: { registrationId: string; isBoarded: boolean }[];
    }) =>
      trip.travellers
        .filter((traveller) => traveller.isBoarded)
        .map((traveller) => traveller.registrationId);
    return {
      organization,
      event,
      terms,
      anna,
      petr,
      board,
      read,
      boardedOn,
    };
  };

  it('saves a mark, takes it back and keeps the participation untouched', async () => {
    const { organization, terms, anna, petr, board, read, boardedOn } =
      await setUp();
    const before = await prisma.registration.findUniqueOrThrow({
      where: { id: anna.id },
      include: { terms: true, payments: true },
    });

    const marked = await board(anna.id, terms[0].id, 'there', '2027-07-01');
    expect(marked).toEqual({ status: 200, body: { isBoarded: true } });
    // Marking again keeps the one mark.
    expect(
      (await board(anna.id, terms[0].id, 'there', '2027-07-01')).status,
    ).toBe(200);
    const [t1] = await read();
    expect(boardedOn(t1.there)).toEqual([anna.id]);
    expect(t1.there.travellers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ registrationId: petr.id, isBoarded: false }),
      ]),
    );
    const stored = await prisma.transportBoarding.findMany({
      where: { registrationId: anna.id },
    });
    expect(stored).toHaveLength(1);
    expect(stored[0].boardedById).toBe(organization.ownerId);

    expect(
      await board(anna.id, terms[0].id, 'there', '2027-07-01', false),
    ).toEqual({ status: 200, body: { isBoarded: false } });
    expect(boardedOn((await read())[0].there)).toEqual([]);

    const after = await prisma.registration.findUniqueOrThrow({
      where: { id: anna.id },
      include: { terms: true, payments: true },
    });
    expect(after).toEqual(before);
  });

  it('keeps journeys apart: direction, stay, term date and event', async () => {
    const { organization, terms, anna, petr, board, read, boardedOn } =
      await setUp();
    await board(anna.id, terms[0].id, 'there', '2027-07-01');
    await board(petr.id, terms[0].id, 'back', '2027-07-07');

    const [t1, t2] = await read();
    expect(boardedOn(t1.there)).toEqual([anna.id]);
    // Anna's way back and her second stay are other journeys.
    expect(boardedOn(t1.back)).toEqual([petr.id]);
    expect(boardedOn(t2.there)).toEqual([]);
    expect(boardedOn(t2.back)).toEqual([]);

    // Another event of the same organization has nothing marked.
    const other = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [term('T1', '2027-07-01', '2027-07-07')],
    });
    await createRegistration(prisma, {
      event: other.event,
      terms: [{ term: other.terms[0], status: 'confirmed' }],
    });
    const otherTrips = (
      await get(organization.ownerId, pathOf(organization.id, other.event.id))
    ).body.terms;
    expect(boardedOn(otherTrips[0].there)).toEqual([]);

    // A moved start is a new journey: the old mark does not carry over, and
    // the old date is refused.
    await prisma.eventTerm.update({
      where: { id: terms[0].id },
      data: { startDate: new Date('2027-07-02T00:00:00Z') },
    });
    expect(boardedOn((await read())[0].there)).toEqual([]);
    const stale = await board(anna.id, terms[0].id, 'there', '2027-07-01');
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('transport_traveller_not_on_trip');
  });

  it('counts only who is on the list now', async () => {
    const { terms, anna, petr, board, read, boardedOn } = await setUp();
    await board(anna.id, terms[0].id, 'there', '2027-07-01');
    await board(petr.id, terms[0].id, 'there', '2027-07-01');
    expect(boardedOn((await read())[0].there)).toHaveLength(2);

    // Petr leaves the term and Anna switches to her own transport there.
    await prisma.registrationTerm.update({
      where: {
        registrationId_termId: { registrationId: petr.id, termId: terms[0].id },
      },
      data: { status: 'cancelled' },
    });
    await prisma.registration.update({
      where: { id: anna.id },
      data: { transportThere: 'own' },
    });
    const [t1] = await read();
    expect(t1.there.travellers).toEqual([]);
    expect(t1.there.own).toBe(1);

    // Someone off the list cannot be marked.
    const refused = await board(petr.id, terms[0].id, 'there', '2027-07-01');
    expect(refused.status).toBe(409);

    // Back on the list, the saved mark of the same journey shows again.
    await prisma.registration.update({
      where: { id: anna.id },
      data: { transportThere: 'shared' },
    });
    expect(boardedOn((await read())[0].there)).toEqual([anna.id]);
  });

  it('needs Premium: once it ends, marking is refused and the saved marks stay', async () => {
    const { organization, event, terms, anna, petr, board } = await setUp();
    await board(anna.id, terms[0].id, 'there', '2027-07-01');
    const day = 24 * 60 * 60 * 1000;
    await prisma.organizationSubscription.updateMany({
      where: { organizationId: organization.id },
      data: {
        startsAt: new Date(Date.now() - 2 * day),
        endsAt: new Date(Date.now() - day),
      },
    });

    for (const [registrationId, isBoarded] of [
      [petr.id, true],
      [anna.id, false],
    ] as const) {
      const refused = await board(
        registrationId,
        terms[0].id,
        'there',
        '2027-07-01',
        isBoarded,
      );
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        code: 'premium_required',
        feature: 'transport_lists',
      });
    }
    const stored = await prisma.transportBoarding.findMany({
      where: { eventId: event.id },
    });
    expect(stored.map((boarding) => boarding.registrationId)).toEqual([
      anna.id,
    ]);
  });

  it('refuses a foreign event, a foreign term and a malformed request', async () => {
    const { organization, event, terms, anna, board } = await setUp();
    const stranger = await createOrganizer(prisma);
    expect(
      (
        await board(
          anna.id,
          terms[0].id,
          'there',
          '2027-07-01',
          true,
          stranger.id,
        )
      ).status,
    ).toBe(404);
    expect(
      await prisma.transportBoarding.count({ where: { eventId: event.id } }),
    ).toBe(0);

    const other = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [term('T1', '2027-07-01', '2027-07-07')],
    });
    expect(
      (await board(anna.id, other.terms[0].id, 'there', '2027-07-01')).status,
    ).toBe(404);
    const foreigner = await createRegistration(prisma, {
      event: other.event,
      terms: [{ term: other.terms[0], status: 'confirmed' }],
    });
    expect(
      (await board(foreigner.id, terms[0].id, 'there', '2027-07-01')).status,
    ).toBe(409);

    const path = boardingPath(
      organization.id,
      event.id,
      terms[0].id,
      'there',
      anna.id,
    );
    expect(
      (await put(organization.ownerId, path, { date: '2027-07-01' })).status,
    ).toBe(400);
    // Not a calendar day: refused as malformed, not as another journey.
    for (const date of ['2027-02-30', '2027-7-1', 20270701]) {
      expect(
        (await put(organization.ownerId, path, { date, isBoarded: true }))
          .status,
      ).toBe(400);
    }
    expect(
      (
        await put(organization.ownerId, path.replace('/there/', '/sideways/'), {
          date: '2027-07-01',
          isBoarded: true,
        })
      ).status,
    ).toBe(400);
    expect(
      (await put(null, path, { date: '2027-07-01', isBoarded: true })).status,
    ).toBe(403);
  });
});
