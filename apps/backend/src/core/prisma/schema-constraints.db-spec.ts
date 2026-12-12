import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@/generated/prisma/client';
import {
  createEvent,
  createOrganization,
  createOrganizer,
  createPayment,
  createRegistration,
  date,
} from '@/testing/factories';
import { PrismaPg } from '@prisma/adapter-pg';

// Database-level guarantees of the domain model (data-model.md §3, §8). Needs a
// migrated Postgres in DATABASE_URL: `pnpm backend test:db`. The service layer
// validates first; these constraints are the safety net under it.

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

const SUMMER = [
  { startDate: '2027-07-01', endDate: '2027-07-07' },
  { startDate: '2027-07-08', endDate: '2027-07-14' },
];

describe('event', () => {
  it('requires firstOpenedAt once it leaves draft', async () => {
    const { event } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      status: 'draft',
    });

    await expect(
      prisma.event.update({
        where: { id: event.id },
        data: { status: 'open' },
      }),
    ).rejects.toThrow(/event_first_opened_chk/);
  });

  it.each([
    [
      'paymentReminderDays',
      { paymentReminderDays: 0 },
      /event_reminder_days_chk/,
    ],
    [
      'changeApprovalDays',
      { changeApprovalDays: -1 },
      /event_change_approval_days_chk/,
    ],
    ['bankCode', { bankCode: '08A0' }, /event_bank_code_chk/],
    [
      'bankAccountNumber',
      { bankAccountNumber: '12-34' },
      /event_bank_number_chk/,
    ],
    [
      'bankAccountPrefix',
      { bankAccountPrefix: '12a' },
      /event_bank_prefix_chk/,
    ],
  ])('rejects an invalid %s', async (_field, data, error) => {
    const { event } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
    });

    await expect(
      prisma.event.update({ where: { id: event.id }, data }),
    ).rejects.toThrow(error);
  });
});

describe('event_term', () => {
  it('allows adjacent terms and rejects ones sharing a day', async () => {
    const { event } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      terms: SUMMER,
    });

    await expect(
      prisma.eventTerm.create({
        data: {
          eventId: event.id,
          label: 'Overlap',
          startDate: date('2027-07-14'),
          endDate: date('2027-07-20'),
          priceMinor: 0,
        },
      }),
    ).rejects.toThrow(/event_term_no_overlap/);
  });

  it('allows the same dates in a different event', async () => {
    const organizationId = (await createOrganization(prisma)).id;
    await createEvent(prisma, { organizationId, terms: SUMMER });

    await expect(
      createEvent(prisma, { organizationId, terms: SUMMER }),
    ).resolves.toBeDefined();
  });

  it('rejects an end before the start and a negative price', async () => {
    const { event } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
    });
    const term = {
      eventId: event.id,
      label: 'Invalid',
      startDate: date('2027-08-10'),
      endDate: date('2027-08-10'),
      priceMinor: 0,
    };

    await expect(
      prisma.eventTerm.create({
        data: { ...term, endDate: date('2027-08-09') },
      }),
    ).rejects.toThrow(/event_term_dates_chk/);
    await expect(
      prisma.eventTerm.create({ data: { ...term, priceMinor: -1 } }),
    ).rejects.toThrow(/event_term_price_chk/);
    await expect(
      prisma.eventTerm.create({ data: term }),
    ).resolves.toBeDefined();
  });
});

describe('room', () => {
  it('rejects a duplicate label in one event', async () => {
    const { event } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      rooms: [{ label: 'Pokoj 1', baseBeds: 2, termIndexes: [] }],
    });

    await expect(
      prisma.room.create({ data: { eventId: event.id, label: 'Pokoj 1' } }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('rejects negative base beds and extra beds in a term', async () => {
    const organizationId = (await createOrganization(prisma)).id;
    const { event, terms, rooms } = await createEvent(prisma, {
      organizationId,
      terms: SUMMER,
      rooms: [{ baseBeds: 2, termIndexes: [] }],
    });
    const data = {
      roomId: rooms[0].id,
      termId: terms[0].id,
      eventId: event.id,
    };

    await expect(
      prisma.roomTermAvailability.create({
        data: { ...data, baseBeds: -1, extraBeds: 0 },
      }),
    ).rejects.toThrow(/room_term_availability_base_beds_chk/);
    await expect(
      prisma.roomTermAvailability.create({
        data: { ...data, baseBeds: 0, extraBeds: -1 },
      }),
    ).rejects.toThrow(/room_term_availability_extra_beds_chk/);
    await expect(
      prisma.roomTermAvailability.create({
        data: { ...data, baseBeds: 0, extraBeds: 0 },
      }),
    ).resolves.toMatchObject({ isAvailable: true });
  });

  it('cannot be made available in a term of another event', async () => {
    const organizationId = (await createOrganization(prisma)).id;
    const first = await createEvent(prisma, {
      organizationId,
      rooms: [{ baseBeds: 2, termIndexes: [] }],
    });
    const second = await createEvent(prisma, { organizationId, terms: SUMMER });

    for (const eventId of [first.event.id, second.event.id]) {
      await expect(
        prisma.roomTermAvailability.create({
          data: {
            roomId: first.rooms[0].id,
            termId: second.terms[0].id,
            eventId,
            baseBeds: 1,
          },
        }),
      ).rejects.toThrow(/Foreign key constraint/);
    }
  });
});

describe('registration', () => {
  it('gets a numeric variable symbol from the sequence', async () => {
    const { event, terms } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      terms: SUMMER,
    });
    const first = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    const second = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'waitlisted' }],
    });

    expect(first.variableSymbol).toMatch(/^[0-9]{7,10}$/);
    expect(Number(second.variableSymbol)).toBeGreaterThan(
      Number(first.variableSymbol),
    );
  });

  it('allows one registration per account and event', async () => {
    const { event, terms } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      terms: SUMMER,
    });
    const email = `twice-${randomUUID()}@example.test`;
    await createRegistration(prisma, {
      event,
      email,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });

    await expect(
      createRegistration(prisma, {
        event,
        email: email.toUpperCase(),
        terms: [{ term: terms[1], status: 'confirmed' }],
      }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('keeps a separate outcome per term', async () => {
    const { event, terms } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      terms: SUMMER,
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [
        { term: terms[0], status: 'confirmed' },
        { term: terms[1], status: 'waitlisted' },
      ],
    });

    const outcomes = await prisma.registrationTerm.findMany({
      where: { registrationId: registration.id },
      orderBy: { term: { startDate: 'asc' } },
      select: { status: true },
    });
    expect(outcomes.map(({ status }) => status)).toEqual([
      'confirmed',
      'waitlisted',
    ]);
  });

  it('cannot select a term of another event', async () => {
    const organizationId = (await createOrganization(prisma)).id;
    const own = await createEvent(prisma, { organizationId, terms: SUMMER });
    const other = await createEvent(prisma, { organizationId, terms: SUMMER });
    const registration = await createRegistration(prisma, {
      event: own.event,
      terms: [{ term: own.terms[0], status: 'confirmed' }],
    });

    await expect(
      prisma.registrationTerm.create({
        data: {
          registrationId: registration.id,
          termId: other.terms[1].id,
          eventId: own.event.id,
          status: 'confirmed',
          priceMinor: 0,
          decidedAt: new Date(),
          queuedAt: new Date(),
        },
      }),
    ).rejects.toThrow(/Foreign key constraint/);
  });

  it('cannot belong to an organization other than its event', async () => {
    const { event, terms } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      terms: SUMMER,
    });
    const foreign = await createOrganization(prisma);

    await expect(
      createRegistration(prisma, {
        event: { ...event, organizationId: foreign.id },
        terms: [{ term: terms[0], status: 'confirmed' }],
      }),
    ).rejects.toThrow(/Foreign key constraint/);
  });

  it('cannot be deleted while it has payments, nor can its terms', async () => {
    const organizer = await createOrganizer(prisma);
    const { event, terms } = await createEvent(prisma, {
      organizationId: (
        await createOrganization(prisma, { ownerId: organizer.id })
      ).id,
      terms: SUMMER,
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    await createPayment(prisma, {
      registration,
      recordedById: organizer.id,
      amountMinor: 100,
    });

    await expect(
      prisma.eventTerm.delete({ where: { id: terms[0].id } }),
    ).rejects.toThrow(/Foreign key constraint/);
    await expect(
      prisma.registration.delete({ where: { id: registration.id } }),
    ).rejects.toThrow(/Foreign key constraint/);
  });
});

describe('payment', () => {
  const setup = async (): Promise<{
    organizerId: string;
    registration: Awaited<ReturnType<typeof createRegistration>>;
  }> => {
    const organizer = await createOrganizer(prisma);
    const organization = await createOrganization(prisma, {
      ownerId: organizer.id,
    });
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: SUMMER,
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    return { organizerId: organizer.id, registration };
  };

  it('rejects a non-positive amount', async () => {
    const { organizerId, registration } = await setup();

    for (const amountMinor of [0, -100]) {
      await expect(
        createPayment(prisma, {
          registration,
          recordedById: organizerId,
          amountMinor,
        }),
      ).rejects.toThrow(/payment_amount_chk/);
    }
  });

  it('requires a recording user exactly for organizer payments', async () => {
    const { organizerId, registration } = await setup();
    const base = {
      organizationId: registration.organizationId,
      registrationId: registration.id,
      amountMinor: 100,
      receivedOn: new Date('2026-10-01T00:00:00Z'),
    };

    await expect(
      prisma.payment.create({
        data: { ...base, submissionKey: randomUUID(), source: 'qr_link' },
      }),
    ).resolves.toBeDefined();
    await expect(
      prisma.payment.create({
        data: {
          ...base,
          submissionKey: randomUUID(),
          source: 'qr_link',
          recordedById: organizerId,
        },
      }),
    ).rejects.toThrow(/payment_recorded_by_chk/);
    await expect(
      prisma.payment.create({
        data: { ...base, submissionKey: randomUUID(), source: 'organizer' },
      }),
    ).rejects.toThrow(/payment_recorded_by_chk/);
  });

  it('ties a bank transfer to one transaction, and a reason to a manual pairing', async () => {
    const { organizerId, registration } = await setup();
    const transaction = await prisma.bankTransaction.create({
      data: {
        organizationId: registration.organizationId,
        eventId: registration.eventId,
        bankTransactionId: randomUUID().slice(0, 30),
        bookedOn: new Date('2026-10-01T00:00:00Z'),
        amountMinor: 100,
        importedById: organizerId,
      },
    });
    const base = {
      organizationId: registration.organizationId,
      registrationId: registration.id,
      amountMinor: 100,
      receivedOn: new Date('2026-10-01T00:00:00Z'),
    };
    const create = (data: {
      source: 'organizer' | 'bank_transfer';
      recordedById?: string;
      bankTransactionId?: string;
      assignmentReason?: string;
    }): Promise<unknown> =>
      prisma.payment.create({
        data: { ...base, submissionKey: randomUUID(), ...data },
      });

    await expect(create({ source: 'bank_transfer' })).rejects.toThrow(
      /payment_bank_transfer_chk/,
    );
    await expect(
      create({
        source: 'organizer',
        recordedById: organizerId,
        bankTransactionId: transaction.id,
      }),
    ).rejects.toThrow(/payment_bank_transfer_chk/);
    // By hand: the organizer and a reason together, never one without the other.
    await expect(
      create({
        source: 'bank_transfer',
        bankTransactionId: transaction.id,
        recordedById: organizerId,
      }),
    ).rejects.toThrow(/payment_recorded_by_chk/);
    await expect(
      create({
        source: 'bank_transfer',
        bankTransactionId: transaction.id,
        recordedById: organizerId,
        assignmentReason: '   ',
      }),
    ).rejects.toThrow(/payment_assignment_reason_chk/);
    await expect(
      create({
        source: 'organizer',
        recordedById: organizerId,
        assignmentReason: 'Důvod',
      }),
    ).rejects.toThrow(/payment_assignment_reason_chk/);
    await expect(
      create({ source: 'bank_transfer', bankTransactionId: transaction.id }),
    ).resolves.toBeDefined();
    // A transaction is credited at most once.
    await expect(
      create({ source: 'bank_transfer', bankTransactionId: transaction.id }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('records a double submit at most once', async () => {
    const { organizerId, registration } = await setup();
    const payment = await createPayment(prisma, {
      registration,
      recordedById: organizerId,
      amountMinor: 50_000,
    });

    await expect(
      prisma.payment.create({
        data: {
          organizationId: payment.organizationId,
          registrationId: payment.registrationId,
          submissionKey: payment.submissionKey,
          amountMinor: payment.amountMinor,
          receivedOn: payment.receivedOn,
          recordedById: organizerId,
        },
      }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('cannot be attached to another organization', async () => {
    const { organizerId, registration } = await setup();
    const foreign = await createOrganization(prisma);

    await expect(
      createPayment(prisma, {
        registration: { ...registration, organizationId: foreign.id },
        recordedById: organizerId,
        amountMinor: 100,
      }),
    ).rejects.toThrow(/Foreign key constraint/);
  });
});

describe('roommate_wish (#339)', () => {
  it('never names oneself nor someone of another event, and goes with either registration', async () => {
    const organizationId = (await createOrganization(prisma)).id;
    const summer = await createEvent(prisma, { organizationId, terms: SUMMER });
    const winter = await createEvent(prisma, {
      organizationId,
      terms: [{ startDate: '2027-12-01', endDate: '2027-12-07' }],
    });
    const register = (
      created: typeof summer,
    ): ReturnType<typeof createRegistration> =>
      createRegistration(prisma, {
        event: created.event,
        terms: [{ term: created.terms[0], status: 'confirmed' }],
      });
    const jana = await register(summer);
    const anna = await register(summer);
    const stranger = await register(winter);
    const wish = (from: string, to: string): Promise<unknown> =>
      prisma.roommateWish.create({
        data: {
          eventId: summer.event.id,
          fromRegistrationId: from,
          toRegistrationId: to,
        },
      });

    await expect(wish(jana.id, jana.id)).rejects.toThrow();
    await expect(wish(jana.id, stranger.id)).rejects.toThrow();
    await wish(jana.id, anna.id);
    await expect(wish(jana.id, anna.id)).rejects.toThrow();

    await prisma.registrationTerm.deleteMany({
      where: { registrationId: anna.id },
    });
    await prisma.registration.delete({ where: { id: anna.id } });
    expect(
      await prisma.roommateWish.count({
        where: { fromRegistrationId: jana.id },
      }),
    ).toBe(0);
  });
});

describe('email_delivery', () => {
  it('requires the target that matches the type', async () => {
    const { event, terms } = await createEvent(prisma, {
      organizationId: (await createOrganization(prisma)).id,
      terms: SUMMER,
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    const recipientEmail = registration.email;

    await expect(
      prisma.emailDelivery.create({
        data: { type: 'registration_confirmation', recipientEmail },
      }),
    ).rejects.toThrow(/email_delivery_target_chk/);
    await expect(
      prisma.emailDelivery.create({
        data: {
          type: 'participant_magic_link',
          recipientEmail,
          registrationId: registration.id,
        },
      }),
    ).rejects.toThrow(/email_delivery_target_chk/);

    await expect(
      prisma.emailDelivery.create({
        data: {
          type: 'registration_confirmation',
          recipientEmail,
          registrationId: registration.id,
          participantAccountId: registration.participantAccountId,
        },
      }),
    ).resolves.toBeDefined();
  });
});

describe('room proposals (#365)', () => {
  const termOf = async () => {
    const organization = await createOrganization(prisma);
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [SUMMER[0]!],
    });
    return { event, term: terms[0]! };
  };
  const proposal = (eventId: string, termId: string) => ({
    eventId,
    termId,
    solverVersion: 'test',
    input: {},
    layoutVersion: 0,
    startedAt: new Date('2027-01-01T10:00:00Z'),
    finishedAt: new Date('2027-01-01T10:00:05Z'),
  });

  it('has a result unless it failed, and a failed one says why', async () => {
    const { event, term } = await termOf();
    const base = proposal(event.id, term.id);

    await expect(
      prisma.accommodationRoomProposal.create({
        data: { ...base, status: 'solved' },
      }),
    ).rejects.toThrow(/accommodation_room_proposal_result_chk/);
    await expect(
      prisma.accommodationRoomProposal.create({
        data: { ...base, status: 'failed', result: {} },
      }),
    ).rejects.toThrow(/accommodation_room_proposal_result_chk/);
    await expect(
      prisma.accommodationRoomProposal.create({
        data: {
          ...base,
          status: 'solved',
          result: {},
          finishedAt: date('2026-12-31'),
        },
      }),
    ).rejects.toThrow(/accommodation_room_proposal_time_chk/);
    await expect(
      prisma.accommodationRoomProposal.create({
        data: { ...base, status: 'solved', result: {}, layoutVersion: -1 },
      }),
    ).rejects.toThrow(/accommodation_room_proposal_layout_version_chk/);
    await expect(
      prisma.accommodationRoomProposal.create({
        data: { ...base, status: 'failed', error: 'Worker crashed' },
      }),
    ).resolves.toBeDefined();
  });

  it('is never changed or removed', async () => {
    const { event, term } = await termOf();
    const stored = await prisma.accommodationRoomProposal.create({
      data: { ...proposal(event.id, term.id), status: 'solved', result: {} },
    });

    await expect(
      prisma.accommodationRoomProposal.update({
        where: { id: stored.id },
        data: { error: 'x' },
      }),
    ).rejects.toThrow(/is immutable/);
    await expect(
      prisma.accommodationRoomProposal.delete({ where: { id: stored.id } }),
    ).rejects.toThrow(/is immutable/);
  });

  it('keeps a running proposal whole on the term state', async () => {
    const { event, term } = await termOf();
    const base = { termId: term.id, eventId: event.id, layoutVersion: 2 };

    await expect(
      prisma.accommodationTermState.create({
        data: { ...base, layoutVersion: -1 },
      }),
    ).rejects.toThrow(/accommodation_term_state_layout_version_chk/);
    await expect(
      prisma.accommodationTermState.create({
        data: { ...base, proposalRunningId: randomUUID() },
      }),
    ).rejects.toThrow(/accommodation_term_state_proposal_running_chk/);
    await expect(
      prisma.accommodationTermState.create({
        data: { ...base, proposalRequestedById: 'someone' },
      }),
    ).rejects.toThrow(/accommodation_term_state_proposal_requested_chk/);
    await expect(
      prisma.accommodationTermState.create({
        data: {
          ...base,
          proposalRunningId: randomUUID(),
          proposalRunningVersion: 3,
          proposalRunningSince: new Date(),
        },
      }),
    ).rejects.toThrow(/accommodation_term_state_proposal_running_chk/);
    await expect(
      prisma.accommodationTermState.create({
        data: {
          ...base,
          proposalRunningId: randomUUID(),
          proposalRunningVersion: 2,
          proposalRunningSince: new Date(),
        },
      }),
    ).resolves.toBeDefined();
  });
});

describe('room_placement (#337)', () => {
  it('keeps the room, term and person in one event, and only confirmable warnings', async () => {
    const owner = await createOrganizer(prisma);
    const organizationId = (
      await createOrganization(prisma, { ownerId: owner.id })
    ).id;
    const { event, terms, rooms } = await createEvent(prisma, {
      organizationId,
      terms: SUMMER,
      rooms: [{ baseBeds: 2, termIndexes: [0, 1] }],
    });
    const other = await createEvent(prisma, {
      organizationId,
      terms: [{ startDate: '2027-09-01', endDate: '2027-09-07' }],
      rooms: [{ baseBeds: 2, termIndexes: [0] }],
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0], status: 'confirmed' }],
    });
    const row = {
      registrationId: registration.id,
      termId: terms[0].id,
      eventId: event.id,
      roomId: rooms[0].id,
      placedById: owner.id,
    };

    // A room of another event.
    await expect(
      prisma.roomPlacement.create({
        data: { ...row, roomId: other.rooms[0].id },
      }),
    ).rejects.toThrow(/Foreign key constraint/);
    // A term the person is not registered in.
    await expect(
      prisma.roomPlacement.create({ data: { ...row, termId: terms[1].id } }),
    ).rejects.toThrow(/Foreign key constraint/);
    await expect(
      prisma.roomPlacement.create({
        data: { ...row, confirmedWarnings: ['room_unavailable'] },
      }),
    ).rejects.toThrow(/room_placement_confirmed_warnings_chk/);

    await prisma.roomPlacement.create({
      data: { ...row, confirmedWarnings: ['mixed', 'extra_bed'] },
    });
    // Leaving the term drops the placement with it.
    await prisma.registrationTerm.delete({
      where: {
        registrationId_termId: {
          registrationId: registration.id,
          termId: terms[0].id,
        },
      },
    });
    expect(
      await prisma.roomPlacement.count({
        where: { registrationId: registration.id },
      }),
    ).toBe(0);
  });
});

describe('room proposal applications (#365)', () => {
  it('counts what it did, belongs to a proposal of its term and is never changed', async () => {
    const owner = await createOrganizer(prisma);
    const organization = await createOrganization(prisma, {
      ownerId: owner.id,
    });
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: SUMMER,
    });
    const proposal = await prisma.accommodationRoomProposal.create({
      data: {
        eventId: event.id,
        termId: terms[0]!.id,
        status: 'solved',
        solverVersion: 'test',
        input: {},
        result: {},
        layoutVersion: 0,
        startedAt: new Date('2027-01-01T10:00:00Z'),
        finishedAt: new Date('2027-01-01T10:00:05Z'),
      },
    });
    const row = {
      eventId: event.id,
      termId: terms[0]!.id,
      proposalId: proposal.id,
      actorId: owner.id,
      added: 1,
      moved: 0,
      removed: 0,
      layoutVersion: 1,
    };

    await expect(
      prisma.roomProposalApplication.create({
        data: { ...row, submissionKey: randomUUID(), removed: -1 },
      }),
    ).rejects.toThrow(/accommodation_proposal_application_counts_chk/);
    await expect(
      prisma.roomProposalApplication.create({
        data: { ...row, submissionKey: randomUUID(), layoutVersion: 0 },
      }),
    ).rejects.toThrow(/accommodation_proposal_application_layout_version_chk/);
    // The proposal of another term.
    await expect(
      prisma.roomProposalApplication.create({
        data: { ...row, submissionKey: randomUUID(), termId: terms[1]!.id },
      }),
    ).rejects.toThrow(/Foreign key constraint/);

    const stored = await prisma.roomProposalApplication.create({
      data: { ...row, submissionKey: randomUUID() },
    });
    await expect(
      prisma.roomProposalApplication.update({
        where: { id: stored.id },
        data: { added: 2 },
      }),
    ).rejects.toThrow(/is immutable/);
    await expect(
      prisma.roomProposalApplication.delete({ where: { id: stored.id } }),
    ).rejects.toThrow(/is immutable/);
  });
});

describe('registration questions (#485)', () => {
  it('takes an answer only from its own question and keeps answered ones', async () => {
    const organization = await createOrganization(prisma);
    const { event, terms } = await createEvent(prisma, {
      organizationId: organization.id,
      terms: SUMMER,
    });
    const registration = await createRegistration(prisma, {
      event,
      terms: [{ term: terms[0]!, status: 'pending' }],
    });
    const question = (
      label: string,
      position: number,
    ): Promise<{ id: string; options: { id: string }[] }> =>
      prisma.registrationQuestion.create({
        data: {
          eventId: event.id,
          label,
          position,
          isRequired: false,
          options: {
            create: [
              { label: 'A', position: 0 },
              { label: 'B', position: 1 },
            ],
          },
        },
        include: { options: true },
      });
    const school = await question('Škola', 0);
    const troop = await question('Oddíl', 1);

    await expect(
      prisma.registrationQuestion.create({
        data: { eventId: event.id, label: ' ', position: 2, isRequired: false },
      }),
    ).rejects.toThrow(/registration_question_label_chk/);
    // An option of another question.
    await expect(
      prisma.registrationAnswer.create({
        data: {
          registrationId: registration.id,
          eventId: event.id,
          questionId: school.id,
          optionId: troop.options[0]!.id,
        },
      }),
    ).rejects.toThrow(/Foreign key constraint/);

    await prisma.registrationAnswer.create({
      data: {
        registrationId: registration.id,
        eventId: event.id,
        questionId: school.id,
        optionId: school.options[0]!.id,
      },
    });
    await expect(
      prisma.registrationQuestionOption.delete({
        where: { id: school.options[0]!.id },
      }),
    ).rejects.toThrow(/Foreign key constraint|violates RESTRICT/);
    await expect(
      prisma.registrationQuestion.delete({ where: { id: school.id } }),
    ).rejects.toThrow(/Foreign key constraint|violates RESTRICT/);
    await prisma.registrationQuestion.delete({ where: { id: troop.id } });
  });
});

describe('indexes of filtered foreign keys', () => {
  it.each([
    ['accommodation_intervention', 'termId'],
    ['registration_result_event', 'registrationId'],
  ])('%s is indexed by %s', async (table, column) => {
    const rows = await prisma.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = ${table}`;
    expect(rows.some((row) => row.indexdef.includes(`("${column}")`))).toBe(
      true,
    );
  });
});
