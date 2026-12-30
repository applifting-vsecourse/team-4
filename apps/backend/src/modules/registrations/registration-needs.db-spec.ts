import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Registration } from '@/generated/prisma/client';
import { EventRegistrationsController } from '@/modules/registrations/controllers/event-registrations.controller';
import { ParticipantRegistrationsController } from '@/modules/registrations/controllers/participant-registrations.controller';
import { PublicRegistrationsController } from '@/modules/registrations/controllers/public-registrations.controller';
import { RegistrationChangesController } from '@/modules/registrations/controllers/registration-changes.controller';
import { changeNeedsOf } from '@/modules/registrations/domain/registration-change';
import {
  RegistrationNeeds,
  SHARED_TRANSPORT,
} from '@/modules/registrations/domain/registration-needs';
import { ChangeApprovalsRepository } from '@/modules/registrations/repositories/change-approvals.repository';
import { EventRegistrationsRepository } from '@/modules/registrations/repositories/event-registrations.repository';
import { OrganizerChangesRepository } from '@/modules/registrations/repositories/organizer-changes.repository';
import { ParticipantChangesRepository } from '@/modules/registrations/repositories/participant-changes.repository';
import { ParticipantRegistrationsRepository } from '@/modules/registrations/repositories/participant-registrations.repository';
import { RegistrationsRepository } from '@/modules/registrations/repositories/registrations.repository';
import { RoommateWishesRepository } from '@/modules/registrations/repositories/roommate-wishes.repository';
import { ChangeApprovalsService } from '@/modules/registrations/services/change-approvals.service';
import { EventRegistrationsService } from '@/modules/registrations/services/event-registrations.service';
import { OrganizerChangesService } from '@/modules/registrations/services/organizer-changes.service';
import { ParticipantChangesService } from '@/modules/registrations/services/participant-changes.service';
import { ParticipantRegistrationsService } from '@/modules/registrations/services/participant-registrations.service';
import { RegistrationConfirmationService } from '@/modules/registrations/services/registration-confirmation.service';
import { RegistrationsService } from '@/modules/registrations/services/registrations.service';
import { confirmationProviders, Mailbox } from '@/testing/confirmation-mail';
import {
  CreatedEvent,
  createEvent,
  createOrganization,
  createRegistration,
} from '@/testing/factories';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// F63 through the HTTP API against a real database: transport, diet and
// health in a new registration, in the participant's change (F35-2a) and in
// the organizer's correction, as both sides read them. Both guards are
// replaced: `x-test-account` names the participant and `x-test-user` the
// organizer. Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

jest.mock('@/core/email/render', () => ({
  renderEmail: (_template: unknown, props: object): Promise<string> =>
    Promise.resolve(JSON.stringify(props)),
}));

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
let confirmation: RegistrationConfirmationService;
const mailbox = new Mailbox();

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [
      PublicRegistrationsController,
      ParticipantRegistrationsController,
      RegistrationChangesController,
      EventRegistrationsController,
    ],
    providers: [
      RegistrationsService,
      RegistrationsRepository,
      ParticipantRegistrationsService,
      ParticipantRegistrationsRepository,
      ParticipantChangesService,
      ParticipantChangesRepository,
      OrganizerChangesService,
      OrganizerChangesRepository,
      ChangeApprovalsService,
      ChangeApprovalsRepository,
      RoommateWishesRepository,
      EventRegistrationsService,
      EventRegistrationsRepository,
      ...confirmationProviders(mailbox),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
  confirmation = app.get(RegistrationConfirmationService);
});

afterAll(() => app.close());

beforeEach(async () => {
  await confirmation.settle();
  mailbox.reset();
});

type Who = { account?: string; user?: string };

type Response<T> = { status: number; body: T; text: string };

const call = async <T = Record<string, unknown>>(
  method: 'GET' | 'POST',
  path: string,
  who: Who,
  body?: unknown,
): Promise<Response<T>> => {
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
  return {
    status: response.status,
    body: (text ? JSON.parse(text) : null) as T,
    text,
  };
};

type Detail = { needs: RegistrationNeeds; version: number };

const inDays = (days: number): string =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

type Fixture = CreatedEvent & { ownerId: string; organizationId: string };

/** Terms: [0] +5 days, [1] +60 days. */
const setup = async (approvalDays: number | null = null): Promise<Fixture> => {
  const organization = await createOrganization(prisma);
  const created = await createEvent(prisma, {
    organizationId: organization.id,
    status: 'open',
    terms: [
      {
        label: 'Turnus 1',
        startDate: inDays(5),
        endDate: inDays(7),
        priceMinor: 240_000,
      },
      {
        label: 'Turnus 2',
        startDate: inDays(60),
        endDate: inDays(62),
        priceMinor: 240_000,
      },
    ],
    rooms: [{ baseBeds: 5, termIndexes: [0, 1] }],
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

/** Transport chosen each way, nothing else: what a registration starts with. */
const BASE = SHARED_TRANSPORT;

const FILLED: RegistrationNeeds = {
  transportThere: 'shared',
  transportThereNote: 'Nastupujeme v Pardubicích.',
  transportBack: 'own',
  transportBackNote: '',
  hasNoDietRestriction: false,
  diet: ['vegetarian', 'lactose_free'],
  dietNote: 'Bez ořechů.',
  health: 'Astma, nosí inhalátor.\nPotřebuje delší přestávky.',
};

const form = (fixture: Fixture, needs?: unknown): Record<string, unknown> => ({
  submissionKey: randomUUID(),
  firstName: 'Jana',
  lastName: 'Nováková',
  email: `jana-${randomUUID().slice(0, 8)}@example.test`,
  phone: '+420 777 123 456',
  termIds: [fixture.terms[1].id],
  ...(needs === undefined ? {} : { needs }),
});

const publicSubmit = (
  fixture: Fixture,
  body: unknown,
): Promise<Response<{ id: string; code?: string }>> =>
  call(
    'POST',
    `public/events/${fixture.event.publicId}/registrations`,
    {},
    body,
  );

const ownDetail = (
  registration: Pick<Registration, 'id'>,
  account: string,
): Promise<Response<Detail>> =>
  call('GET', `participant/registrations/${registration.id}`, {
    account,
  });

const managed = (fixture: Fixture, registrationId: string): string =>
  `organizations/${fixture.organizationId}/events/${fixture.event.id}/registrations/${registrationId}`;

const organizerDetail = (
  fixture: Fixture,
  registrationId: string,
): Promise<Response<Detail>> =>
  call('GET', managed(fixture, registrationId), {
    user: fixture.ownerId,
  });

const register = (
  fixture: Fixture,
  termIndexes: number[] = [0, 1],
): Promise<Registration> =>
  createRegistration(prisma, {
    event: fixture.event,
    terms: termIndexes.map((index) => ({
      term: fixture.terms[index],
      status: 'confirmed',
    })),
  });

const stored = (registrationId: string): Promise<Registration> =>
  prisma.registration.findUniqueOrThrow({ where: { id: registrationId } });

/** Reviews and submits a participant change the way the form does. */
type Submitted = {
  outcome: string;
  change: { id: string; summary: { needs: unknown } };
};

const change = async (
  registration: Registration,
  needs: unknown,
): Promise<Response<Submitted>> => {
  const who = { account: registration.participantAccountId };
  const base = `participant/registrations/${registration.id}/changes`;
  const proposal = { needs, moves: [], cancelledTermIds: [] };
  const preview = await call<{ version: number; requiresApproval: boolean }>(
    'POST',
    `${base}/preview`,
    who,
    proposal,
  );
  expect(preview.status).toBe(200);
  return call<Submitted>('POST', base, who, {
    ...proposal,
    expectedVersion: preview.body.version,
    expectsApproval: preview.body.requiresApproval,
  });
};

describe('a new registration', () => {
  it('stores the needs once and shows them to the participant and the organizer', async () => {
    const fixture = await setup();

    const result = await publicSubmit(
      fixture,
      form(fixture, {
        ...FILLED,
        diet: ['lactose_free', 'vegetarian'],
        dietNote: '  Bez ořechů.  ',
      }),
    );

    expect(result.status).toBe(201);
    // The public result and the confirmation carry none of it.
    expect(result.text).not.toContain('inhalátor');
    const row = await stored(result.body.id);
    const own = await ownDetail(row, row.participantAccountId);
    expect(own.body.needs).toEqual(FILLED);
    const organizer = await organizerDetail(fixture, row.id);
    expect(organizer.body.needs).toEqual(FILLED);
  });

  it('saves the optional needs left out as not provided, never as "Bez omezení"', async () => {
    const fixture = await setup();

    const result = await publicSubmit(fixture, form(fixture, BASE));

    expect(result.status).toBe(201);
    const organizer = await organizerDetail(fixture, result.body.id);
    expect(organizer.body.needs).toEqual(BASE);
  });

  it.each([
    ['without needs', undefined],
    ['without transport back', { ...BASE, transportBack: null }],
  ])(
    'needs the transport each way (S5-03): refuses one %s',
    async (_, needs) => {
      const fixture = await setup();

      const result = await publicSubmit(fixture, form(fixture, needs));

      expect(result.status).toBe(400);
      expect(
        await prisma.registration.count({
          where: { eventId: fixture.event.id },
        }),
      ).toBe(0);
    },
  );

  it.each([
    ['"Bez omezení" with a diet', { hasNoDietRestriction: true }],
    ['an unknown diet', { diet: ['paleo'] }],
    ['an unknown transport', { transportThere: 'bus' }],
    ['a health text over 2000 characters', { health: 'x'.repeat(2001) }],
  ])('refuses %s and saves nothing', async (_, override) => {
    const fixture = await setup();

    const result = await publicSubmit(
      fixture,
      form(fixture, { ...FILLED, ...override }),
    );

    expect(result.status).toBe(400);
    expect(
      await prisma.registration.count({ where: { eventId: fixture.event.id } }),
    ).toBe(0);
  });

  it('takes a retry with other needs as another submission of the same key', async () => {
    const fixture = await setup();
    const body = form(fixture, FILLED);
    expect((await publicSubmit(fixture, body)).status).toBe(201);

    const retry = await publicSubmit(fixture, {
      ...body,
      needs: { ...FILLED, health: '' },
    });

    expect(retry.status).toBe(409);
    expect(retry.body.code).toBe('submission_key_reused');
  });
});

describe('the participant changes the needs (F35-2a)', () => {
  it('changes them at once without a threshold', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);

    const result = await change(registration, FILLED);

    expect(result.body.outcome).toBe('applied');
    // Health is recorded by its kind only (#561).
    expect(result.body.change.summary).toMatchObject({
      needs: { original: changeNeedsOf(BASE), proposed: changeNeedsOf(FILLED) },
      health: 'added',
    });
    const organizer = await organizerDetail(fixture, registration.id);
    expect(organizer.body).toMatchObject({ needs: FILLED, version: 1 });
  });

  it('keeps the original needs until the organizer approves, judged by every active term', async () => {
    // Turnus 1 starts within the threshold, so the whole registration waits.
    const fixture = await setup(14);
    const registration = await register(fixture);

    const result = await change(registration, FILLED);

    expect(result.body.outcome).toBe('requested');
    const own = await ownDetail(
      registration,
      registration.participantAccountId,
    );
    // The health note never waits (#561); transport and diet do.
    expect(own.body.needs).toEqual({ ...BASE, health: FILLED.health });

    const approved = await call(
      'POST',
      `${managed(fixture, registration.id)}/changes/${result.body.change.id}/approve`,
      { user: fixture.ownerId },
    );
    expect(approved.status).toBe(200);
    const after = await ownDetail(
      registration,
      registration.participantAccountId,
    );
    expect(after.body.needs).toEqual(FILLED);
  });

  it('clears the optional needs again', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);
    await change(registration, FILLED);

    const result = await change(registration, BASE);

    expect(result.body.outcome).toBe('applied');
    const row = await stored(registration.id);
    expect(row).toMatchObject({ ...BASE, version: 2 });
  });

  it('changes the transport of a way, but never clears it (S5-03)', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);

    const cleared = await call(
      'POST',
      `participant/registrations/${registration.id}/changes/preview`,
      { account: registration.participantAccountId },
      {
        needs: { ...BASE, transportBack: null },
        moves: [],
        cancelledTermIds: [],
      },
    );
    expect(cleared.status).toBe(400);
    expect(cleared.body.code).toBe('transport_required');

    const result = await change(registration, {
      ...BASE,
      transportBack: 'own',
    });
    expect(result.body.outcome).toBe('applied');
    expect(await stored(registration.id)).toMatchObject({
      transportThere: 'shared',
      transportBack: 'own',
    });
  });

  it('refuses "Bez omezení" with a diet and changes nothing', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);

    const result = await call(
      'POST',
      `participant/registrations/${registration.id}/changes/preview`,
      { account: registration.participantAccountId },
      {
        needs: { ...FILLED, hasNoDietRestriction: true },
        moves: [],
        cancelledTermIds: [],
      },
    );

    expect(result.status).toBe(400);
    expect(await stored(registration.id)).toMatchObject({ version: 0 });
  });
});

describe('the organizer changes the needs (F10-1)', () => {
  const organizerChange = (
    fixture: Fixture,
    registrationId: string,
    who: string,
    body: Record<string, unknown>,
  ) =>
    call(
      'POST',
      `${managed(fixture, registrationId)}/changes`,
      { user: who },
      { moves: [], cancelledTermIds: [], ...body },
    );

  it('changes only the needs, at once, and both sides see the same values', async () => {
    const fixture = await setup(14);
    const registration = await register(fixture);

    const result = await organizerChange(
      fixture,
      registration.id,
      fixture.ownerId,
      { expectedVersion: 0, needs: FILLED },
    );

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ status: 'applied' });
    const own = await ownDetail(
      registration,
      registration.participantAccountId,
    );
    expect(own.body.needs).toEqual(FILLED);
    const row = await stored(registration.id);
    expect(row).toMatchObject({
      ...FILLED,
      version: 1,
      firstName: registration.firstName,
      phone: registration.phone,
    });
  });

  it('clears optional needs that were filled in', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);
    await change(registration, FILLED);

    const result = await organizerChange(
      fixture,
      registration.id,
      fixture.ownerId,
      { expectedVersion: 1, needs: BASE },
    );

    expect(result.status).toBe(200);
    expect(await stored(registration.id)).toMatchObject(BASE);
  });

  it('refuses a change made on an older version and keeps the newer data', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);
    await change(registration, FILLED);

    const result = await organizerChange(
      fixture,
      registration.id,
      fixture.ownerId,
      { expectedVersion: 0, needs: BASE },
    );

    expect(result.status).toBe(409);
    expect(result.body.code).toBe('registration_stale');
    expect(await stored(registration.id)).toMatchObject(FILLED);
  });

  it('waits until a participant change request is decided', async () => {
    const fixture = await setup(14);
    const registration = await register(fixture);
    const request = await change(registration, FILLED);
    expect(request.body.outcome).toBe('requested');

    // The request's health note was saved at once (#561).
    const result = await organizerChange(
      fixture,
      registration.id,
      fixture.ownerId,
      { expectedVersion: 1, needs: { ...BASE, health: 'Astma' } },
    );

    expect(result.status).toBe(409);
    expect(result.body.code).toBe('change_pending');
    expect(await stored(registration.id)).toMatchObject({
      ...BASE,
      health: FILLED.health,
      version: 1,
    });
  });

  it('refuses "Bez omezení" with a diet', async () => {
    const fixture = await setup();
    const registration = await register(fixture);

    const result = await organizerChange(
      fixture,
      registration.id,
      fixture.ownerId,
      { expectedVersion: 0, needs: { ...FILLED, hasNoDietRestriction: true } },
    );

    expect(result.status).toBe(400);
    expect(await stored(registration.id)).toMatchObject({ version: 0 });
  });

  it('reaches no registration of another organizer or event', async () => {
    const fixture = await setup();
    const registration = await register(fixture);
    const stranger = await setup();

    const asStranger = await organizerChange(
      fixture,
      registration.id,
      stranger.ownerId,
      { expectedVersion: 0, needs: FILLED },
    );
    const otherEvent = await organizerChange(
      stranger,
      registration.id,
      stranger.ownerId,
      { expectedVersion: 0, needs: FILLED },
    );
    const read = await call('GET', managed(fixture, registration.id), {
      user: stranger.ownerId,
    });

    expect([asStranger.status, otherEvent.status, read.status]).toEqual([
      404, 404, 404,
    ]);
    expect(await stored(registration.id)).toMatchObject(BASE);
  });
});

describe('the health note leaves no trace (#561)', () => {
  const NOTE = FILLED.health;
  const changes = (fixture: Fixture, registration: Registration) =>
    Promise.all([
      call<{ changes: unknown[] }>(
        'GET',
        `participant/registrations/${registration.id}/changes`,
        { account: registration.participantAccountId },
      ),
      call<{ changes: unknown[] }>(
        'GET',
        `${managed(fixture, registration.id)}/changes`,
        { user: fixture.ownerId },
      ),
    ]);

  /** Neither API nor any stored change holds the text. */
  const expectNoText = async (
    fixture: Fixture,
    registration: Registration,
  ): Promise<void> => {
    const [own, organizer] = await changes(fixture, registration);
    expect(own.status).toBe(200);
    expect(organizer.status).toBe(200);
    for (const response of [own, organizer]) {
      expect(response.text).not.toContain('inhalátor');
    }
    const rows = await prisma.registrationChange.findMany({
      where: { registrationId: registration.id },
    });
    expect(JSON.stringify(rows)).not.toContain('inhalátor');
  };

  const decide = (
    fixture: Fixture,
    registration: Registration,
    changeId: string,
    decision: 'approve' | 'reject',
  ) =>
    call<{ status: string; code?: string }>(
      'POST',
      `${managed(fixture, registration.id)}/changes/${changeId}/${decision}`,
      { user: fixture.ownerId },
    );

  it('clears the note from the registration and keeps only its kind in the history', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);
    await change(registration, { ...BASE, health: NOTE });

    const cleared = await change(registration, BASE);

    expect(cleared.body.outcome).toBe('applied');
    expect((await stored(registration.id)).health).toBe('');
    const [own] = await changes(fixture, registration);
    expect(
      own.body.changes.map(
        (row) => (row as { summary: { health: string } }).summary.health,
      ),
    ).toEqual(['cleared', 'added']);
    await expectNoText(fixture, registration);
  });

  it('saves a note-only change at once inside the approval threshold, leaving no request to decide', async () => {
    // Turnus 1 starts within the threshold, so other changes wait.
    const fixture = await setup(14);
    const registration = await register(fixture);

    const added = await change(registration, { ...BASE, health: NOTE });

    expect(added.status).toBe(200);
    expect(added.body.outcome).toBe('applied');
    expect((await stored(registration.id)).health).toBe(NOTE);
    expect(
      await prisma.registrationChange.count({
        where: { registrationId: registration.id, status: 'pending' },
      }),
    ).toBe(0);
    // Nothing blocks the next change, which waits for approval as usual.
    const next = await change(registration, {
      ...BASE,
      dietNote: 'Bez lepku.',
      health: NOTE,
    });
    expect(next.body.outcome).toBe('requested');
    await expectNoText(fixture, registration);
  });

  it('saves the note at once while a request waits, which stays approvable and never brings it back', async () => {
    // Turnus 1 starts within the threshold, so changes wait for approval.
    const fixture = await setup(14);
    const registration = await register(fixture);
    await prisma.registration.update({
      where: { id: registration.id },
      data: { health: NOTE },
    });
    const request = await change(registration, {
      ...BASE,
      dietNote: 'Bez lepku.',
      health: NOTE,
    });
    expect(request.body.outcome).toBe('requested');

    // A request blocks other changes, but not clearing the note.
    const blocked = await call<{ code: string }>(
      'POST',
      `participant/registrations/${registration.id}/changes/preview`,
      { account: registration.participantAccountId },
      {
        moves: [],
        cancelledTermIds: [],
        needs: { ...BASE, dietNote: 'Jiná poznámka.', health: NOTE },
      },
    );
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('change_pending');
    const cleared = await change(registration, BASE);
    expect(cleared.status).toBe(200);
    expect(cleared.body.outcome).toBe('applied');
    expect((await stored(registration.id)).health).toBe('');

    const approved = await decide(
      fixture,
      registration,
      request.body.change.id,
      'approve',
    );
    expect(approved.status).toBe(200);
    expect(await stored(registration.id)).toMatchObject({
      dietNote: 'Bez lepku.',
      health: '',
    });
    await expectNoText(fixture, registration);
  });

  it('keeps a note saved with a rejected request, and the rejection holds no text', async () => {
    const fixture = await setup(14);
    const registration = await register(fixture);
    const request = await change(registration, FILLED);
    expect(request.body.outcome).toBe('requested');

    const rejected = await decide(
      fixture,
      registration,
      request.body.change.id,
      'reject',
    );

    expect(rejected.status).toBe(200);
    expect(await stored(registration.id)).toMatchObject({
      ...BASE,
      health: NOTE,
    });
    await change(registration, BASE);
    await expectNoText(fixture, registration);
  });

  it('refuses a form opened before the note was cleared, and a repeated submit, so neither restores it', async () => {
    const fixture = await setup(null);
    const registration = await register(fixture);
    await change(registration, { ...BASE, health: NOTE });
    // The organizer opens the form while the note is still there…
    const opened = await organizerDetail(fixture, registration.id);
    // …and the participant clears it meanwhile.
    await change(registration, BASE);

    const late = await call(
      'POST',
      `${managed(fixture, registration.id)}/changes`,
      { user: fixture.ownerId },
      {
        moves: [],
        cancelledTermIds: [],
        expectedVersion: opened.body.version,
        needs: { ...opened.body.needs, dietNote: 'Bez ořechů.' },
      },
    );
    const repeated = await call(
      'POST',
      `participant/registrations/${registration.id}/changes`,
      { account: registration.participantAccountId },
      {
        moves: [],
        cancelledTermIds: [],
        needs: { ...BASE, health: NOTE },
        expectedVersion: opened.body.version,
        expectsApproval: false,
      },
    );

    expect(late.status).toBe(409);
    expect(repeated.status).toBe(409);
    expect((await stored(registration.id)).health).toBe('');
    await expectNoText(fixture, registration);
  });

  it('approves a request and clears the note at the same time without restoring it', async () => {
    const fixture = await setup(14);
    const registration = await register(fixture);
    await prisma.registration.update({
      where: { id: registration.id },
      data: { health: NOTE },
    });
    const request = await change(registration, {
      ...BASE,
      dietNote: 'Bez lepku.',
      health: NOTE,
    });
    const who = { account: registration.participantAccountId };
    const base = `participant/registrations/${registration.id}/changes`;

    const [approved, cleared] = await Promise.all([
      decide(fixture, registration, request.body.change.id, 'approve'),
      call('POST', base, who, {
        moves: [],
        cancelledTermIds: [],
        needs: BASE,
        expectedVersion: 0,
        expectsApproval: false,
      }),
    ]);

    // Whichever comes first, the request is approved and the note is never
    // written back; a clear that came second must be made again.
    expect(approved.status).toBe(200);
    const row = await stored(registration.id);
    expect(row.dietNote).toBe('Bez lepku.');
    expect(row.health).toBe(cleared.status === 200 ? '' : NOTE);
    if (cleared.status !== 200) await change(registration, BASE);
    expect((await stored(registration.id)).health).toBe('');
    await expectNoText(fixture, registration);
  });
});

describe('the database', () => {
  it('never stores "Bez omezení" together with a diet choice', async () => {
    const fixture = await setup();
    const registration = await register(fixture);

    await expect(
      prisma.registration.update({
        where: { id: registration.id },
        data: { hasNoDietRestriction: true, diet: ['vegan'] },
      }),
    ).rejects.toThrow(/registration_diet_exclusive_chk/);
  });
});
