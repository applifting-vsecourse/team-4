import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { AccommodationEvaluationRepository } from '@/modules/accommodation/repositories/accommodation-evaluation.repository';
import {
  HardAttributeAnswers,
  RegistrationHardAttributeAnswers,
} from '@/modules/accommodation/repositories/hard-attribute-answers.repository';
import { TermFeasibility } from '@/modules/accommodation/services/term-feasibility';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { ParticipantAccessService } from '@/modules/participant-access/services/participant-access.service';
import { PublicRegistrationsController } from '@/modules/registrations/controllers/public-registrations.controller';
import {
  RegistrationNeeds,
  SHARED_TRANSPORT,
} from '@/modules/registrations/domain/registration-needs';
import { RegistrationsRepository } from '@/modules/registrations/repositories/registrations.repository';
import { RegistrationConfirmationService } from '@/modules/registrations/services/registration-confirmation.service';
import { RegistrationsService } from '@/modules/registrations/services/registrations.service';
import { RoomsRepository } from '@/modules/rooms/repositories/rooms.repository';
import { RoomsService } from '@/modules/rooms/services/rooms.service';
import { confirmationProviders, Mailbox } from '@/testing/confirmation-mail';
import {
  CreatedEvent,
  createEvent,
  createOrganization,
  RoomInput,
  TermInput,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// react-email's renderer cannot load under jest (see `render-markup.ts`), so
// the props are rendered as JSON; the template itself has its own spec.
jest.mock('@/core/email/render', () => ({
  renderEmail: (_template: unknown, props: object): Promise<string> =>
    Promise.resolve(JSON.stringify(props)),
}));

// S2-08 through the public HTTP API against a real database: validation, the
// event and term locks, the per-term decision, uniqueness and retries, and
// what is stored. No sign-in is involved. Concurrency is real: requests are
// fired together and queue on the row locks.
// Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;
let rooms: RoomsService;
let confirmation: RegistrationConfirmationService;
const mailbox = new Mailbox();

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [PublicRegistrationsController],
    providers: [
      RegistrationsService,
      RegistrationsRepository,
      RoomsService,
      RoomsRepository,
      TermFeasibility,
      AccommodationEvaluationRepository,
      {
        provide: HardAttributeAnswers,
        useClass: RegistrationHardAttributeAnswers,
      },
      ...confirmationProviders(mailbox),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
  rooms = app.get(RoomsService);
  confirmation = app.get(RegistrationConfirmationService);
});

afterAll(() => app.close());

// Response bodies are asserted field by field; typing every DTO here adds nothing.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Call = { status: number; body: any };

const submit = async (publicId: string, body: unknown): Promise<Call> => {
  const response = await fetch(
    `${baseUrl}/public/events/${publicId}/registrations`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const T1: TermInput = {
  startDate: '2027-07-01',
  endDate: '2027-07-07',
  label: 'T1',
  priceMinor: 450_050,
};
const T2: TermInput = {
  startDate: '2027-07-15',
  endDate: '2027-07-21',
  label: 'T2',
  priceMinor: 390_000,
};

type EventFixture = CreatedEvent & {
  publicId: string;
  termIds: string[];
  scope: EventScope;
};

type FormBody = {
  submissionKey: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  termIds: string[];
  needs: RegistrationNeeds;
};

const eventWith = async (
  options: {
    terms?: TermInput[];
    rooms?: RoomInput[];
    status?: 'draft' | 'open' | 'closed';
  } = {},
): Promise<EventFixture> => {
  const organization = await createOrganization(prisma);
  const created = await createEvent(prisma, {
    organizationId: organization.id,
    status: options.status ?? 'open',
    terms: options.terms ?? [T1, T2],
    rooms: options.rooms ?? [],
  });
  return {
    ...created,
    publicId: created.event.publicId,
    termIds: created.terms.map((term) => term.id),
    scope: {
      organizationId: organization.id,
      ownerId: organization.ownerId,
      eventId: created.event.id,
    },
  };
};

const form = (
  termIds: string[],
  overrides: Record<string, unknown> = {},
): FormBody => ({
  submissionKey: randomUUID(),
  firstName: 'Jana',
  lastName: 'Nováková',
  email: `jana-${randomUUID().slice(0, 8)}@example.test`,
  phone: '+420 777 123 456',
  termIds,
  needs: SHARED_TRANSPORT,
  ...overrides,
});

const statusesOf = (body: {
  terms: { label: string; status: string }[];
}): Record<string, string> =>
  Object.fromEntries(body.terms.map((term) => [term.label, term.status]));

const confirmedIn = (termId: string): Promise<number> =>
  prisma.registrationTerm.count({ where: { termId, status: 'confirmed' } });

const waitingIn = (termId: string): Promise<number> =>
  prisma.registrationTerm.count({ where: { termId, status: 'pending' } });

const registrationsOf = (eventId: string): Promise<number> =>
  prisma.registration.count({ where: { eventId } });

// Earlier tests do not wait for their e-mail; let it land before the next one starts.
beforeEach(async () => {
  await confirmation.settle();
  mailbox.reset();
});

describe('saving a registration', () => {
  it('stores the submission with every term waiting for the organizer and records one confirmation e-mail', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    const body = form(f.termIds, { email: '  Jana.Novakova@Example.TEST ' });

    const response = await submit(f.publicId, body);

    expect(response.status).toBe(201);
    expect(statusesOf(response.body)).toEqual({
      T1: 'pending',
      T2: 'pending',
    });
    expect(response.body).toMatchObject({
      firstName: 'Jana',
      lastName: 'Nováková',
      email: 'Jana.Novakova@Example.TEST',
      phone: '+420777123456',
      selectedPriceMinor: 840_050,
    });
    expect(
      response.body.terms.map((term: { label: string }) => term.label),
    ).toEqual(['T1', 'T2']);
    expect(response.body).not.toHaveProperty('capacity');

    await confirmation.settle();
    const stored = await prisma.registration.findUniqueOrThrow({
      where: { id: response.body.id },
      include: { terms: true, participantAccount: true, emails: true },
    });
    expect(stored).toMatchObject({
      eventId: f.event.id,
      organizationId: f.event.organizationId,
      submissionKey: body.submissionKey,
      email: 'Jana.Novakova@Example.TEST',
      phone: '+420777123456',
      bankAccountNumber: f.event.bankAccountNumber,
      bankCode: f.event.bankCode,
      paymentReminderDays: f.event.paymentReminderDays,
      paymentReminderAt: null,
    });
    expect(stored.variableSymbol).toMatch(/^\d{1,10}$/);
    expect(stored.participantAccount.email).toBe('jana.novakova@example.test');
    expect(
      stored.terms.map(({ termId, priceMinor }) => ({ termId, priceMinor })),
    ).toEqual(
      expect.arrayContaining([
        { termId: f.termIds[0], priceMinor: 450_050 },
        { termId: f.termIds[1], priceMinor: 390_000 },
      ]),
    );
    expect(stored.emails).toEqual([
      expect.objectContaining({
        type: 'registration_confirmation',
        status: 'accepted',
        recipientEmail: 'Jana.Novakova@Example.TEST',
      }),
    ]);
  });

  it('saves a registration without any free bed as waiting, not as an error', async () => {
    const f = await eventWith();

    const response = await submit(f.publicId, form(f.termIds));

    expect(response.status).toBe(201);
    expect(statusesOf(response.body)).toEqual({
      T1: 'pending',
      T2: 'pending',
    });
  });

  it('lets no saved registration take a bed, whatever the capacity', async () => {
    const f = await eventWith({
      terms: [{ ...T1, priceMinor: 0 }],
      rooms: [{ baseBeds: 1, termIndexes: [0] }],
    });

    const first = await submit(f.publicId, form(f.termIds));
    const second = await submit(f.publicId, form(f.termIds));

    expect(statusesOf(first.body)).toEqual({ T1: 'pending' });
    expect(statusesOf(second.body)).toEqual({ T1: 'pending' });
    expect(await confirmedIn(f.termIds[0])).toBe(0);
  });

  it('saves a registration to a free event without payment settings and asks for no payment (S3-C04)', async () => {
    const f = await eventWith({ terms: [{ ...T1, priceMinor: 0 }] });
    await prisma.event.update({
      where: { id: f.event.id },
      data: {
        bankAccountNumber: null,
        bankCode: null,
        paymentReminderDays: null,
      },
    });

    const result = await submit(f.publicId, form(f.termIds));

    expect(result.status).toBe(201);
    expect(result.body).toMatchObject({
      selectedPriceMinor: 0,
      amountDueMinor: 0,
      paymentInstructions: null,
      paymentLinkToken: null,
    });
    const stored = await prisma.registration.findFirstOrThrow({
      where: { eventId: f.event.id },
    });
    expect(stored).toMatchObject({
      bankAccountNumber: null,
      bankCode: null,
      paymentReminderDays: null,
      paymentReminderAt: null,
    });
  });
});

describe('nothing is due on receipt (S3-01)', () => {
  const oneBed = [{ baseBeds: 1, termIndexes: [0] }];

  it('has no obligation, reminder date or payment request before a term is confirmed', async () => {
    const f = await eventWith({
      terms: [
        { ...T1, priceMinor: 100_000 },
        { ...T2, priceMinor: 200_000 },
      ],
      rooms: oneBed,
    });

    const response = await submit(f.publicId, form(f.termIds));

    expect(response.body).toMatchObject({
      selectedPriceMinor: 300_000,
      amountDueMinor: 0,
      paymentInstructions: null,
      paymentLinkToken: null,
    });
    const stored = await prisma.registration.findUniqueOrThrow({
      where: { id: response.body.id },
    });
    expect(stored.paymentReminderAt).toBeNull();
  });

  it('gives every registration its own VS', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 5, termIndexes: [0] }] });

    const responses = await Promise.all(
      [1, 2, 3].map(() => submit(f.publicId, form(f.termIds))),
    );

    const stored = await prisma.registration.findMany({
      where: { id: { in: responses.map((response) => response.body.id) } },
      select: { variableSymbol: true },
    });
    expect(new Set(stored.map((row) => row.variableSymbol)).size).toBe(3);
  });

  it('keeps the payment settings of a repeat and of an existing registration after the settings change', async () => {
    const f = await eventWith({ rooms: oneBed });
    const body = form(f.termIds);
    const original = await submit(f.publicId, body);

    await prisma.event.update({
      where: { id: f.event.id },
      data: {
        bankAccountNumber: '999999',
        bankCode: '0800',
        paymentReminderDays: 3,
      },
    });
    const repeated = await submit(f.publicId, body);
    const stored = await prisma.registration.findUniqueOrThrow({
      where: { id: original.body.id },
    });

    expect(repeated).toEqual({ status: 200, body: original.body });
    expect(stored).toMatchObject({
      bankAccountNumber: '123457',
      bankCode: '0100',
      paymentReminderDays: 14,
    });
  });
});

describe('the last bed under concurrency', () => {
  it('saves every one of many simultaneous registrations as waiting', async () => {
    const f = await eventWith({
      terms: [T1],
      rooms: [{ baseBeds: 1, termIndexes: [0] }],
    });

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => submit(f.publicId, form(f.termIds))),
    );

    expect(responses.map((response) => response.status)).toEqual(
      Array(8).fill(201),
    );
    expect(await waitingIn(f.termIds[0])).toBe(8);
    expect(await confirmedIn(f.termIds[0])).toBe(0);
    expect(await registrationsOf(f.event.id)).toBe(8);
  });

  it('lets a concurrent room change through, since a submission takes no bed', async () => {
    const f = await eventWith({
      terms: [T1],
      rooms: [{ baseBeds: 2, termIndexes: [0] }],
    });
    const roomId = f.rooms[0].id;

    const [shrink, ...submits] = await Promise.allSettled([
      rooms.update(f.scope, roomId, {
        label: 'Room 1',
        terms: f.termIds.map((termId) => ({
          termId,
          isAvailable: true,
          baseBeds: 1,
          extraBeds: 0,
        })),
      }),
      ...Array.from({ length: 4 }, () => submit(f.publicId, form(f.termIds))),
    ]);

    expect(shrink.status).toBe('fulfilled');
    for (const result of submits) {
      expect(result).toMatchObject({
        status: 'fulfilled',
        value: { status: 201 },
      });
    }
    expect(await waitingIn(f.termIds[0])).toBe(4);
  });
});

describe('one registration per e-mail and event', () => {
  it('saves only one of simultaneous submissions of the same e-mail, in any case or spacing', async () => {
    const f = await eventWith({
      rooms: [{ baseBeds: 5, termIndexes: [0, 1] }],
    });
    const email = `dup-${randomUUID().slice(0, 8)}@example.test`;
    const variants = [email, email.toUpperCase(), ` ${email} `, email];

    const responses = await Promise.all(
      variants.map((variant) =>
        submit(f.publicId, form(f.termIds, { email: variant })),
      ),
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    for (const refused of responses.filter((r) => r.status !== 201)) {
      expect(refused).toEqual({
        status: 409,
        body: {
          statusCode: 409,
          code: 'already_registered',
          field: 'email',
          message: 'Přihláška s tímto e-mailem na tuto akci již existuje.',
        },
      });
    }
    expect(await registrationsOf(f.event.id)).toBe(1);
    expect(await waitingIn(f.termIds[0])).toBe(1);
  });

  it('does not change the existing registration and reveals nothing of it', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    const original = await submit(f.publicId, form([f.termIds[0]]));

    const again = await submit(
      f.publicId,
      form(f.termIds, {
        email: original.body.email,
        firstName: 'Jiná',
        phone: '+421 905 123 456',
      }),
    );

    expect(again.status).toBe(409);
    expect(JSON.stringify(again.body)).not.toContain(original.body.id);
    const stored = await prisma.registration.findUniqueOrThrow({
      where: { id: original.body.id },
      include: { terms: true },
    });
    expect(stored.firstName).toBe('Jana');
    expect(stored.terms).toHaveLength(1);
    expect(await registrationsOf(f.event.id)).toBe(1);
    expect(
      await prisma.emailDelivery.count({
        where: { recipientEmail: original.body.email },
      }),
    ).toBe(1);
  });

  it('lets the same e-mail register for another event', async () => {
    const first = await eventWith();
    const second = await eventWith();
    const email = `twice-${randomUUID().slice(0, 8)}@example.test`;

    const a = await submit(first.publicId, form(first.termIds, { email }));
    const b = await submit(second.publicId, form(second.termIds, { email }));

    expect([a.status, b.status]).toEqual([201, 201]);
    expect(await prisma.participantAccount.count({ where: { email } })).toBe(1);
  });

  it('binds the registration to the account of its normalized e-mail and leaves its profile unchanged (S4-08)', async () => {
    const event = await eventWith();
    const email = `profile-${randomUUID().slice(0, 8)}@example.test`;
    await prisma.participantAccount.create({
      data: {
        email,
        firstName: 'Anna',
        lastName: 'Nováková',
        phone: '+420604123456',
      },
    });

    const saved = await submit(
      event.publicId,
      form(event.termIds, {
        email: `  ${email.toUpperCase()} `,
        firstName: 'Jiná',
        lastName: 'Osoba',
        phone: '+421 902 123 456',
      }),
    );

    expect(saved.status).toBe(201);
    const account = await prisma.participantAccount.findUniqueOrThrow({
      where: { email },
      include: { registrations: { select: { firstName: true } } },
    });
    expect(account).toMatchObject({
      firstName: 'Anna',
      lastName: 'Nováková',
      phone: '+420604123456',
      registrations: [{ firstName: 'Jiná' }],
    });
  });
});

describe('repeating a submission', () => {
  it('returns the stored result for the same key and content, even after capacity and state changed', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    const body = form(f.termIds);
    const original = await submit(f.publicId, body);

    // Capacity grows (T2 would now confirm) and the event leaves `open`.
    await prisma.room.create({
      data: { eventId: f.event.id, label: 'Extra' },
    });
    await prisma.event.update({
      where: { id: f.event.id },
      data: { status: 'closed' },
    });
    const repeated = await submit(f.publicId, {
      ...body,
      phone: '+420777123456',
      termIds: [...f.termIds].reverse(),
    });

    expect(repeated).toEqual({ status: 200, body: original.body });
    expect(await registrationsOf(f.event.id)).toBe(1);
    expect(
      await prisma.emailDelivery.count({
        where: { registrationId: original.body.id },
      }),
    ).toBe(1);
  });

  it('refuses the same key with changed content and keeps what was saved', async () => {
    const f = await eventWith({
      rooms: [{ baseBeds: 2, termIndexes: [0, 1] }],
    });
    const body = form([f.termIds[0]]);
    const original = await submit(f.publicId, body);

    const changed = await submit(f.publicId, { ...body, termIds: f.termIds });
    const otherEvent = await eventWith();
    const elsewhere = await submit(otherEvent.publicId, {
      ...body,
      termIds: otherEvent.termIds,
    });

    for (const refused of [changed, elsewhere]) {
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('submission_key_reused');
    }
    const stored = await prisma.registrationTerm.findMany({
      where: { registrationId: original.body.id },
    });
    expect(stored.map((term) => term.termId)).toEqual([f.termIds[0]]);
    expect(await registrationsOf(otherEvent.event.id)).toBe(0);
  });

  it('saves one registration when the same submission arrives several times at once', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    const body = form(f.termIds);

    const responses = await Promise.all(
      Array.from({ length: 4 }, () => submit(f.publicId, body)),
    );

    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 200, 201]);
    expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
    expect(await registrationsOf(f.event.id)).toBe(1);
    expect(await waitingIn(f.termIds[0])).toBe(1);
  });

  it('decides a retry of an unsaved submission against the current event', async () => {
    const f = await eventWith({ status: 'draft' });
    const body = form(f.termIds);

    expect((await submit(f.publicId, body)).status).toBe(404);
    await prisma.event.update({
      where: { id: f.event.id },
      data: { status: 'open', firstOpenedAt: new Date() },
    });
    const retried = await submit(f.publicId, body);

    expect(retried.status).toBe(201);
    expect(await registrationsOf(f.event.id)).toBe(1);
  });
});

describe('refused submissions save nothing', () => {
  it('answers 404 alike for a draft, a closed and an unknown event', async () => {
    const draft = await eventWith({ status: 'draft' });
    const closed = await eventWith({ status: 'closed' });

    const responses = [
      await submit(draft.publicId, form(draft.termIds)),
      await submit(closed.publicId, form(closed.termIds)),
      await submit('nonexistent12', form([randomUUID()])),
      await submit('x y', form([randomUUID()])),
    ];

    for (const response of responses) {
      expect(response).toEqual({
        status: 404,
        body: {
          statusCode: 404,
          code: 'event_unavailable',
          message: 'Přihlašování na tuto akci není dostupné.',
        },
      });
    }
    expect(await registrationsOf(draft.event.id)).toBe(0);
    expect(await registrationsOf(closed.event.id)).toBe(0);
  });

  it('refuses a term of another event', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    const other = await eventWith();
    const body = form([f.termIds[0], other.termIds[0]]);

    const response = await submit(f.publicId, body);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'term_unknown',
      field: 'termIds',
    });
    expect(await registrationsOf(f.event.id)).toBe(0);
    expect(
      await prisma.participantAccount.count({ where: { email: body.email } }),
    ).toBe(0);
  });

  it('rolls everything back when saving fails part-way and lets the retry succeed', async () => {
    const f = await eventWith({
      rooms: [{ baseBeds: 1, termIndexes: [0, 1] }],
    });
    const body = form(f.termIds, {
      email: `fail-${randomUUID().slice(0, 8)}@example.test`,
    });
    // Fails the last insert of the transaction, after the registration and its
    // terms were written.
    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION test_fail_email() RETURNS trigger AS $$
      BEGIN
        IF NEW."recipientEmail" LIKE 'fail-%' THEN RAISE EXCEPTION 'injected failure'; END IF;
        RETURN NEW;
      END $$ LANGUAGE plpgsql`);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER test_fail_email BEFORE INSERT ON "email_delivery"
      FOR EACH ROW EXECUTE FUNCTION test_fail_email()`);
    let failed: Call;
    try {
      failed = await submit(f.publicId, body);
    } finally {
      await prisma.$executeRawUnsafe(
        `DROP TRIGGER test_fail_email ON "email_delivery"`,
      );
      await prisma.$executeRawUnsafe(`DROP FUNCTION test_fail_email()`);
    }

    expect(failed.status).toBe(500);
    expect(await registrationsOf(f.event.id)).toBe(0);
    expect(
      await prisma.registrationTerm.count({ where: { eventId: f.event.id } }),
    ).toBe(0);
    expect(
      await prisma.participantAccount.count({ where: { email: body.email } }),
    ).toBe(0);

    const retried = await submit(f.publicId, body);
    expect(retried.status).toBe(201);
    expect(statusesOf(retried.body)).toEqual({
      T1: 'pending',
      T2: 'pending',
    });
  });
});

describe('participation terms confirmation (F07)', () => {
  const withConditions = async (conditions: string) => {
    const f = await eventWith();
    await prisma.event.update({
      where: { id: f.event.id },
      data: { conditions },
    });
    return f;
  };

  it('refuses a submission without the confirmation when the event has terms, and saves nothing', async () => {
    const f = await withConditions('Zálohu uhraďte do 7 dnů.');

    for (const extra of [{}, { conditionsConfirmed: false }] as Record<
      string,
      unknown
    >[]) {
      const response = await submit(f.publicId, form(f.termIds, extra));
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: 'conditions_unconfirmed',
        field: 'conditionsConfirmed',
      });
    }
    expect(await registrationsOf(f.event.id)).toBe(0);
  });

  it('saves the confirmed submission without recording the confirmation', async () => {
    const f = await withConditions('Zálohu uhraďte do 7 dnů.');
    const response = await submit(
      f.publicId,
      form(f.termIds, { conditionsConfirmed: true }),
    );

    expect(response.status).toBe(201);
    const stored = await prisma.registration.findFirstOrThrow({
      where: { eventId: f.event.id },
    });
    expect(JSON.stringify(stored)).not.toMatch(/onditions/);
  });

  it('needs no confirmation when the terms are empty or blank', async () => {
    for (const conditions of ['', '  \n ']) {
      const f = await withConditions(conditions);
      const response = await submit(f.publicId, form(f.termIds));
      expect(response.status).toBe(201);
    }
  });

  it('returns the stored result for a replay even when the terms appeared since', async () => {
    const f = await withConditions('');
    const body = form(f.termIds);
    const original = await submit(f.publicId, body);
    await prisma.event.update({
      where: { id: f.event.id },
      data: { conditions: 'Nové podmínky.' },
    });

    const repeated = await submit(f.publicId, body);

    expect(repeated).toEqual({ status: 200, body: original.body });
  });

  it('refuses a confirmation that is not a boolean', async () => {
    const f = await withConditions('');
    const response = await submit(
      f.publicId,
      form(f.termIds, { conditionsConfirmed: 'yes' }),
    );
    expect(response.status).toBe(400);
  });
});

describe('validation', () => {
  it.each([
    ['without a term', { termIds: [] }, 'Vyberte alespoň jeden termín.'],
    ['without a first name', { firstName: '  ' }, 'Vyplňte jméno.'],
    ['without a last name', { lastName: undefined }, 'Vyplňte příjmení.'],
    ['with an invalid e-mail', { email: 'jana@' }, 'Zadejte platný e-mail.'],
    [
      'with a phone without the prefix',
      { phone: '777 123 456' },
      'Zadejte telefon s mezinárodní předvolbou, např. +420 777 123 456.',
    ],
    [
      'with a phone that cannot exist',
      { phone: '+420 12' },
      'Zadejte telefon s mezinárodní předvolbou, např. +420 777 123 456.',
    ],
    [
      'with a price from the client',
      { priceMinor: 0 },
      'property priceMinor should not exist',
    ],
    [
      'with an unknown gender answer',
      { gender: 'unknown' },
      'Vyberte jednu z nabízených odpovědí.',
    ],
    [
      'with several gender answers at once',
      { gender: ['female', 'male'] },
      'Vyberte jednu z nabízených odpovědí.',
    ],
    [
      'with own gender words beside another answer',
      { gender: 'female', genderOther: 'nebinární' },
      'Vlastní odpověď lze uvést jen u „Jiná odpověď“.',
    ],
    [
      'with own gender words and no answer',
      { genderOther: 'nebinární' },
      'Vlastní odpověď lze uvést jen u „Jiná odpověď“.',
    ],
    [
      'with own gender words too long',
      { gender: 'other', genderOther: 'x'.repeat(101) },
      'Vlastní odpověď může mít nejvýše 100 znaků.',
    ],
  ])('refuses a form %s', async (_, overrides, message) => {
    const f = await eventWith();

    const response = await submit(f.publicId, form(f.termIds, overrides));

    expect(response.status).toBe(400);
    expect(response.body.message).toContain(message);
    expect(await registrationsOf(f.event.id)).toBe(0);
  });

  it.each([
    ['+420 777 123 456', '+420777123456'],
    ['+44 7911 123456', '+447911123456'],
    ['+49 30 901820', '+4930901820'],
  ])('accepts the phone %s and stores %s', async (phone, stored) => {
    const f = await eventWith();

    const response = await submit(f.publicId, form(f.termIds, { phone }));

    expect(response.status).toBe(201);
    expect(response.body.phone).toBe(stored);
  });

  // F64: voluntary, one answer, kept per registration and out of the result.
  it.each([
    ['without an answer', {}, null, null],
    ['with no answer sent as null', { gender: null }, null, null],
    ['with "Žena"', { gender: 'female' }, 'female', null],
    ['with "Nechci uvést"', { gender: 'undisclosed' }, 'undisclosed', null],
    ['with "Jiná odpověď" alone', { gender: 'other' }, 'other', null],
    [
      'with "Jiná odpověď" and blank own words',
      { gender: 'other', genderOther: '   ' },
      'other',
      null,
    ],
    [
      'with "Jiná odpověď" and own words',
      { gender: 'other', genderOther: '  nebinární ' },
      'other',
      'nebinární',
    ],
  ])('saves a form %s', async (_, overrides, gender, genderOther) => {
    const f = await eventWith();

    const response = await submit(f.publicId, form(f.termIds, overrides));

    expect(response.status).toBe(201);
    expect(response.body).not.toHaveProperty('gender');
    expect(response.body).not.toHaveProperty('genderOther');
    const saved = await prisma.registration.findUniqueOrThrow({
      where: { id: response.body.id },
      select: { gender: true, genderOther: true },
    });
    expect(saved).toEqual({ gender, genderOther });
  });

  it('keeps own words only with "Jiná odpověď" in the database', async () => {
    const f = await eventWith();
    const response = await submit(
      f.publicId,
      form(f.termIds, { gender: 'other', genderOther: 'nebinární' }),
    );

    await expect(
      prisma.registration.update({
        where: { id: response.body.id },
        data: { gender: 'female' },
      }),
    ).rejects.toThrow(/registration_gender_other_chk/);
  });
});

describe('confirmation e-mail (S2-15)', () => {
  type Sent = {
    eventName: string;
    terms: { label: string; status: string; priceMinor: number }[];
    selectedPriceMinor: number;
    payment: {
      amountMinor: number;
      variableSymbol: string;
      account: { number: string; bankCode: string };
      reminderAt: string;
    } | null;
    url: string;
    payUrl: string | null;
  };

  const lastMail = (): { to: string; subject: string; props: Sent } => {
    const mail = mailbox.sent[mailbox.sent.length - 1];
    return {
      to: mail.to,
      subject: mail.subject,
      props: JSON.parse(mail.html) as Sent,
    };
  };

  const tokenOf = (url: string): string =>
    new URL(url).searchParams.get('token') as string;

  it('sends the saved result to the contact e-mail, with a link that opens the participant list', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    const email = `mixed-${randomUUID().slice(0, 8)}@example.test`;

    const response = await submit(f.publicId, form(f.termIds, { email }));
    await confirmation.settle();

    expect(mailbox.sent).toHaveLength(1);
    const { to, subject, props } = lastMail();
    expect(to).toBe(email);
    expect(subject).toBe(`akc.io — přihláška přijata: ${f.event.name}`);
    expect(props.eventName).toBe(f.event.name);
    expect(props.terms).toEqual([
      expect.objectContaining({
        label: 'T1',
        status: 'pending',
        priceMinor: 450_050,
      }),
      expect.objectContaining({
        label: 'T2',
        status: 'pending',
        priceMinor: 390_000,
      }),
    ]);
    // The price of the selection is not the amount to pay: nothing is
    // confirmed yet, so there are no payment instructions (S3-01).
    expect(props.selectedPriceMinor).toBe(840_050);
    expect(props.payment).toBeNull();
    expect(props.payUrl).toBeNull();

    // The link is single-use and signs the participant in; the e-mail is
    // not stored, only the hash of the token.
    const access = app.get(ParticipantAccessService);
    const session = await access.openSession(tokenOf(props.url));
    expect(await access.identify(session.token)).toMatchObject({
      email: email,
    });
    await expect(access.openSession(tokenOf(props.url))).rejects.toMatchObject({
      response: { code: 'magic_link_invalid' },
    });
    const delivery = await prisma.emailDelivery.findFirstOrThrow({
      where: { registrationId: response.body.id },
    });
    expect(delivery).toMatchObject({
      status: 'accepted',
      providerMessageId: 'msg-1',
      errorMessage: null,
    });
  });

  it('keeps the registration and records a failure without the token when sending fails', async () => {
    const f = await eventWith({ rooms: [{ baseBeds: 1, termIndexes: [0] }] });
    mailbox.failWith = 'provider rejected the message';
    mailbox.failReply = 550;
    mailbox.echoBodyInError = true;

    const response = await submit(f.publicId, form(f.termIds));
    await confirmation.settle();

    expect(response.status).toBe(201);
    expect(await registrationsOf(f.event.id)).toBe(1);
    const delivery = await prisma.emailDelivery.findFirstOrThrow({
      where: { registrationId: response.body.id },
    });
    expect(delivery.status).toBe('failed');
    expect(delivery.errorMessage).toContain('provider rejected the message');
    const link = await prisma.participantMagicLink.findFirstOrThrow({
      where: { participantAccountId: delivery.participantAccountId! },
    });
    expect(link.consumedAt).toBeNull();
    // Nothing that could open the account may reach the log row.
    expect(delivery.errorMessage).not.toMatch(/token=|[A-Za-z0-9_-]{43}/);

    // No automatic retry, and the failed row is not queued again.
    await confirmation.settle();
    expect(mailbox.sent).toHaveLength(0);
    expect(
      await prisma.emailDelivery.count({
        where: { registrationId: response.body.id },
      }),
    ).toBe(1);
  });

  it('does not send for a repeat, a duplicate or a rolled-back submission', async () => {
    const f = await eventWith({
      rooms: [{ baseBeds: 2, termIndexes: [0, 1] }],
    });
    const body = form(f.termIds);

    const first = await submit(f.publicId, body);
    const repeat = await submit(f.publicId, body);
    const duplicate = await submit(
      f.publicId,
      form(f.termIds, { email: body.email.toUpperCase() }),
    );
    const unknownTerm = await submit(
      f.publicId,
      form([randomUUID()], {
        email: `rolled-${randomUUID().slice(0, 8)}@example.test`,
      }),
    );
    await confirmation.settle();

    expect([
      first.status,
      repeat.status,
      duplicate.status,
      unknownTerm.status,
    ]).toEqual([201, 200, 409, 400]);
    expect(mailbox.sent).toHaveLength(1);
    expect(
      await prisma.emailDelivery.count({
        where: { registrationId: first.body.id },
      }),
    ).toBe(1);
  });

  it('does not send for an event that is not open', async () => {
    const f = await eventWith({ status: 'draft' });
    const response = await submit(f.publicId, form(f.termIds));
    await confirmation.settle();

    expect(response.status).toBe(404);
    expect(mailbox.sent).toHaveLength(0);
  });
});
