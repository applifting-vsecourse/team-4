import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { ParticipationStatus } from '@/generated/prisma/client';
import { TermDecisionController } from '@/modules/accommodation/controllers/term-decision.controller';
import { AccommodationEvaluationRepository } from '@/modules/accommodation/repositories/accommodation-evaluation.repository';
import {
  HardAttributeAnswers,
  RegistrationHardAttributeAnswers,
} from '@/modules/accommodation/repositories/hard-attribute-answers.repository';
import { OrderMovesRepository } from '@/modules/accommodation/repositories/order-moves.repository';
import { RegistrationAccommodationRepository } from '@/modules/accommodation/repositories/registration-accommodation.repository';
import { TermDecisionRepository } from '@/modules/accommodation/repositories/term-decision.repository';
import { TermEvaluationRepository } from '@/modules/accommodation/repositories/term-evaluation.repository';
import { TermDecisionService } from '@/modules/accommodation/services/term-decision.service';
import { TermFeasibility } from '@/modules/accommodation/services/term-feasibility';
import { RoomsController } from '@/modules/rooms/controllers/rooms.controller';
import { RoomsRepository } from '@/modules/rooms/repositories/rooms.repository';
import { RoomsService } from '@/modules/rooms/services/rooms.service';
import {
  CreatedEvent,
  createEvent,
  createOrganization,
  createRegistration,
} from '@/testing/factories';
import { FreeLimitsRepository } from '@/modules/plans/repositories/free-limits.repository';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// #560 through the HTTP API against a real database: a room change is
// checked by the same rule as a confirmation, so the confirmed participants
// still fit the rooms as the accommodation rules split them. The guard is
// replaced: `x-test-user` names the organizer. Needs a migrated Postgres in
// DATABASE_URL: `pnpm backend test:db`.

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

// Each check of a split term starts a solver worker.
jest.setTimeout(30_000);

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [RoomsController, TermDecisionController],
    providers: [
      RoomsService,
      RoomsRepository,
      TermDecisionService,
      TermDecisionRepository,
      FreeLimitsService,
      FreeLimitsRepository,
      OrderMovesRepository,
      RegistrationAccommodationRepository,
      TermEvaluationRepository,
      AccommodationEvaluationRepository,
      TermFeasibility,
      {
        provide: HardAttributeAnswers,
        useClass: RegistrationHardAttributeAnswers,
      },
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
  user: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-test-user': user },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

type Fixture = CreatedEvent & { ownerId: string; base: string };

/** Two terms, rooms A and B of 4 beds in both, rooms split by gender. */
const setup = async (): Promise<Fixture> => {
  const organization = await createOrganization(prisma);
  const created = await createEvent(prisma, {
    organizationId: organization.id,
    status: 'open',
    terms: [
      { label: 'T1', startDate: '2027-07-01', endDate: '2027-07-07' },
      { label: 'T2', startDate: '2027-08-01', endDate: '2027-08-07' },
    ],
    rooms: [
      { label: 'A', baseBeds: 4, termIndexes: [0, 1] },
      { label: 'B', baseBeds: 4, termIndexes: [0, 1] },
    ],
  });
  await prisma.accommodationRules.create({
    data: {
      eventId: created.event.id,
      hardAttribute: 'gender',
      nonDeterminingValues: ['other', 'undisclosed'],
    },
  });
  return {
    ...created,
    ownerId: organization.ownerId,
    base: `organizations/${organization.id}/events/${created.event.id}`,
  };
};

/** A person in the given terms with that status. */
const person = async (
  f: Fixture,
  gender: 'female' | 'male',
  termIndexes: number[],
  status: ParticipationStatus = 'confirmed',
) => {
  const registration = await createRegistration(prisma, {
    event: f.event,
    terms: termIndexes.map((index) => ({ term: f.terms[index], status })),
  });
  return prisma.registration.update({
    where: { id: registration.id },
    data: { gender },
  });
};

/** Three boys and three girls confirmed in the terms. */
const threeAndThree = async (f: Fixture, termIndexes: number[]) => {
  for (const gender of ['male', 'female'] as const)
    for (let n = 0; n < 3; n++) await person(f, gender, termIndexes);
};

/** Room A with `beds` beds in the terms given and unavailable elsewhere. */
const roomA = (f: Fixture, beds: Record<number, number>) => ({
  label: 'A',
  terms: f.terms.map((term, index) => ({
    termId: term.id,
    isAvailable: beds[index] !== undefined,
    baseBeds: beds[index] ?? 0,
    extraBeds: 0,
  })),
});

const bedsOfA = async (f: Fixture): Promise<Record<string, number>> =>
  Object.fromEntries(
    (
      await prisma.roomTermAvailability.findMany({
        where: { roomId: f.rooms[0].id },
        include: { term: true },
      })
    ).map((row) => [row.term.label, row.isAvailable ? row.baseBeds : 0]),
  );

describe('a room change keeps the confirmed participants fitting (#560)', () => {
  it('refuses shrinking a room the split needs, though the beds still add up', async () => {
    const f = await setup();
    await threeAndThree(f, [0]);

    const refused = await call(
      f.ownerId,
      'PUT',
      `${f.base}/rooms/${f.rooms[0].id}`,
      roomA(f, { 0: 2, 1: 4 }),
    );

    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({
      code: 'incompatible_rooms',
      conflicts: [
        {
          termId: f.terms[0].id,
          termLabel: 'T1',
          reason: 'incompatible_rooms',
          proposedCapacity: 6,
          confirmedParticipants: 6,
        },
      ],
    });
    expect(await bedsOfA(f)).toEqual({ T1: 4, T2: 4 });
  });

  it('names every term it refuses, with the reason of each, and changes none', async () => {
    const f = await setup();
    await threeAndThree(f, [0]);
    // T2 holds seven people: one room cannot hold them.
    for (let n = 0; n < 4; n++) await person(f, 'male', [1]);
    for (let n = 0; n < 3; n++) await person(f, 'female', [1]);

    // Room A of 2 beds: T1 cannot split 3 + 3, T2 has 6 beds for 7.
    const removed = await call(
      f.ownerId,
      'PUT',
      `${f.base}/rooms/${f.rooms[0].id}`,
      roomA(f, { 0: 2, 1: 2 }),
    );

    expect(removed.status).toBe(409);
    expect(removed.body.code).toBe('capacity_below_confirmed');
    expect(
      removed.body.conflicts.map(
        (conflict: { termLabel: string; reason: string }) => [
          conflict.termLabel,
          conflict.reason,
        ],
      ),
    ).toEqual([
      ['T1', 'incompatible_rooms'],
      ['T2', 'capacity'],
    ]);
    expect(await bedsOfA(f)).toEqual({ T1: 4, T2: 4 });
  });

  it('allows a change that keeps the split possible, and any change elsewhere', async () => {
    const f = await setup();
    await threeAndThree(f, [0]);

    // Three beds still hold one group; T2 has nobody confirmed.
    const saved = await call(
      f.ownerId,
      'PUT',
      `${f.base}/rooms/${f.rooms[0].id}`,
      roomA(f, { 0: 3 }),
    );

    expect(saved.status).toBe(200);
    expect(await bedsOfA(f)).toEqual({ T1: 3, T2: 0 });
  });

  it('lets corrections of a term that did not fit already go in any order', async () => {
    const f = await setup();
    await threeAndThree(f, [0]);
    // Made infeasible behind the check's back, as data from before #560.
    await prisma.roomTermAvailability.updateMany({
      where: { roomId: f.rooms[0].id, termId: f.terms[0].id },
      data: { baseBeds: 1, extraBeds: 1 },
    });

    // Moving a bed from base to extra keeps the total: not blamed on it.
    const shifted = await call(
      f.ownerId,
      'PUT',
      `${f.base}/rooms/${f.rooms[0].id}`,
      {
        label: 'A',
        terms: [
          {
            termId: f.terms[0].id,
            isAvailable: true,
            baseBeds: 2,
            extraBeds: 0,
          },
          {
            termId: f.terms[1].id,
            isAvailable: true,
            baseBeds: 4,
            extraBeds: 0,
          },
        ],
      },
    );
    expect(shifted.status).toBe(200);

    // Fewer beds than people are still refused by the count.
    const short = await call(
      f.ownerId,
      'PUT',
      `${f.base}/rooms/${f.rooms[1].id}`,
      {
        label: 'B',
        terms: [
          {
            termId: f.terms[0].id,
            isAvailable: true,
            baseBeds: 2,
            extraBeds: 0,
          },
          {
            termId: f.terms[1].id,
            isAvailable: true,
            baseBeds: 4,
            extraBeds: 0,
          },
        ],
      },
    );
    expect(short.status).toBe(409);
    expect(short.body).toMatchObject({
      code: 'capacity_below_confirmed',
      conflicts: [{ termLabel: 'T1', reason: 'capacity' }],
    });

    // The fix itself is saved.
    const fixed = await call(
      f.ownerId,
      'PUT',
      `${f.base}/rooms/${f.rooms[0].id}`,
      roomA(f, { 0: 4, 1: 4 }),
    );
    expect(fixed.status).toBe(200);
  });

  it('never ends with both a confirmation and a room change that cannot be satisfied together', async () => {
    const f = await setup();
    // Three boys and two girls confirmed, a third girl waits.
    for (let n = 0; n < 3; n++) await person(f, 'male', [0]);
    for (let n = 0; n < 2; n++) await person(f, 'female', [0]);
    const waiting = await person(f, 'female', [0], 'pending');

    const [confirmed, shrunk] = await Promise.all([
      call(
        f.ownerId,
        'POST',
        `${f.base}/accommodation/terms/${f.terms[0].id}/registrations/${waiting.id}/decision`,
        { decision: 'confirm', submissionKey: randomUUID() },
      ),
      call(
        f.ownerId,
        'PUT',
        `${f.base}/rooms/${f.rooms[0].id}`,
        roomA(f, { 0: 2, 1: 4 }),
      ),
    ]);

    // Two girls fit a room of 2, three do not: at most one of them wins.
    expect([confirmed.status, shrunk.status]).not.toEqual([200, 200]);
    expect([confirmed.status, shrunk.status]).toContain(200);
    const status = await prisma.registrationTerm.findFirstOrThrow({
      where: { registrationId: waiting.id, termId: f.terms[0].id },
    });
    const beds = await bedsOfA(f);
    expect(status.status === 'confirmed' && beds.T1 === 2).toBe(false);
  });
});
