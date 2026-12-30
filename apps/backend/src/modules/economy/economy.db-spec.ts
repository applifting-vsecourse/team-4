import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Registration } from '@/generated/prisma/client';
import { EconomyController } from '@/modules/economy/controllers/economy.controller';
import { EconomyRepository } from '@/modules/economy/repositories/economy.repository';
import { EconomyService } from '@/modules/economy/services/economy.service';
import { RefundsController } from '@/modules/registrations/controllers/refunds.controller';
import { EventRegistrationsRepository } from '@/modules/registrations/repositories/event-registrations.repository';
import { RefundsRepository } from '@/modules/registrations/repositories/refunds.repository';
import { RefundsService } from '@/modules/registrations/services/refunds.service';
import {
  createEvent,
  createOrganization,
  createPayment,
  createRegistration,
  subscribePremium,
} from '@/testing/factories';
import { ENTITLEMENT_PROVIDERS } from '@/testing/plans';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// Through the HTTP API against a real database: refunds against the
// received payments, expenses and the economic overview. Only the BetterAuth
// session is replaced: `x-test-user` names the caller.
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

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [RefundsController, EconomyController],
    providers: [
      RefundsService,
      RefundsRepository,
      EventRegistrationsRepository,
      EconomyService,
      EconomyRepository,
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

const call = async (
  method: string,
  userId: string | null,
  path: string,
  body?: unknown,
): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(userId ? { 'x-test-user': userId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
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

type Fixture = {
  ownerId: string;
  organizationId: string;
  eventId: string;
  eventPath: string;
  registration: Registration;
  refunds: string;
};

/** An event with one confirmed registration owing 1 000 Kč, which paid `paidMinor`. */
const fixture = async (
  paidMinor = 100_000,
  { isPremium = true } = {},
): Promise<Fixture> => {
  const organization = await createOrganization(prisma);
  if (isPremium) await subscribePremium(prisma, organization.id);
  const created = await createEvent(prisma, {
    organizationId: organization.id,
    terms: [T1],
  });
  const registration = await createRegistration(prisma, {
    event: created.event,
    terms: [{ term: created.terms[0], status: 'confirmed' }],
  });
  if (paidMinor > 0) {
    await createPayment(prisma, {
      registration,
      recordedById: organization.ownerId,
      amountMinor: paidMinor,
    });
  }
  const eventPath = `organizations/${organization.id}/events/${created.event.id}`;
  return {
    ownerId: organization.ownerId,
    organizationId: organization.id,
    eventId: created.event.id,
    eventPath,
    registration,
    refunds: `${eventPath}/registrations/${registration.id}/refunds`,
  };
};

const refund = (
  amountMinor: number,
  submissionKey = randomUUID(),
): {
  submissionKey: string;
  amountMinor: number;
  refundedOn: string;
  note: string;
} => ({ submissionKey, amountMinor, refundedOn: '2026-10-05', note: 'Storno' });

describe('recording a refund', () => {
  it('lowers what the registration has paid and keeps the payment', async () => {
    const f = await fixture();
    const { status, body } = await call(
      'POST',
      f.ownerId,
      f.refunds,
      refund(30_000),
    );
    expect(status).toBe(201);
    expect(body.paidMinor).toBe(70_000);
    expect(body.refundedMinor).toBe(30_000);
    expect(body.balanceMinor).toBe(30_000);
    expect(body.payments).toHaveLength(1);
    expect(body.refunds).toHaveLength(1);
  });

  it('answers a repeat of the same submission without a second record', async () => {
    const f = await fixture();
    const input = refund(10_000);
    expect((await call('POST', f.ownerId, f.refunds, input)).status).toBe(201);
    expect((await call('POST', f.ownerId, f.refunds, input)).status).toBe(200);
    expect(
      await prisma.refund.count({
        where: { registrationId: f.registration.id },
      }),
    ).toBe(1);
    const other = { ...input, amountMinor: 20_000 };
    const reused = await call('POST', f.ownerId, f.refunds, other);
    expect(reused.status).toBe(409);
    expect(reused.body.code).toBe('submission_key_reused');
  });

  it('refuses more than the payments still hold, also across refunds', async () => {
    const f = await fixture(50_000);
    expect(
      (await call('POST', f.ownerId, f.refunds, refund(30_000))).status,
    ).toBe(201);
    const over = await call('POST', f.ownerId, f.refunds, refund(30_000));
    expect(over.status).toBe(409);
    expect(over.body.code).toBe('refund_exceeds_payments');
    expect(over.body.refundableMinor).toBe(20_000);
    expect(
      (await call('POST', f.ownerId, f.refunds, refund(20_000))).status,
    ).toBe(201);
  });

  it('lets concurrent refunds never exceed the received amount', async () => {
    const f = await fixture(50_000);
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        call('POST', f.ownerId, f.refunds, refund(20_000)),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    const stored = await prisma.refund.aggregate({
      where: { registrationId: f.registration.id },
      _sum: { amountMinor: true },
    });
    expect(stored._sum.amountMinor).toBe(40_000);
  });

  it('refuses a refund without a received payment', async () => {
    const f = await fixture(0);
    const { status, body } = await call(
      'POST',
      f.ownerId,
      f.refunds,
      refund(1_000),
    );
    expect(status).toBe(409);
    expect(body.refundableMinor).toBe(0);
  });

  it('rejects an invalid amount and a future date, saving nothing', async () => {
    const f = await fixture();
    expect((await call('POST', f.ownerId, f.refunds, refund(0))).status).toBe(
      400,
    );
    const future = await call('POST', f.ownerId, f.refunds, {
      ...refund(1_000),
      refundedOn: '2999-01-01',
    });
    expect(future.status).toBe(400);
    expect(future.body.code).toBe('refunded_on_future');
    expect(
      await prisma.refund.count({
        where: { registrationId: f.registration.id },
      }),
    ).toBe(0);
  });

  it('corrects and removes a refund, rechecking the limit', async () => {
    const f = await fixture(50_000);
    const created = await call('POST', f.ownerId, f.refunds, refund(10_000));
    const id = created.body.refunds[0].id as string;
    const tooMuch = await call('PUT', f.ownerId, `${f.refunds}/${id}`, {
      amountMinor: 60_000,
      refundedOn: '2026-10-06',
    });
    expect(tooMuch.status).toBe(409);
    const ok = await call('PUT', f.ownerId, `${f.refunds}/${id}`, {
      amountMinor: 50_000,
      refundedOn: '2026-10-06',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.paidMinor).toBe(0);
    const removed = await call('DELETE', f.ownerId, `${f.refunds}/${id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.paidMinor).toBe(50_000);
    expect((await call('DELETE', f.ownerId, `${f.refunds}/${id}`)).status).toBe(
      404,
    );
  });

  it('is not available to another organizer or without a session', async () => {
    const f = await fixture();
    const stranger = await createOrganization(prisma);
    expect(
      (await call('POST', stranger.ownerId, f.refunds, refund(1_000))).status,
    ).toBe(404);
    expect((await call('POST', null, f.refunds, refund(1_000))).status).toBe(
      403,
    );
  });
});

/** A create request: the fields with a key of its own. */
const submitted = <T extends object>(
  fields: T,
): T & { submissionKey: string } => ({
  ...fields,
  submissionKey: randomUUID(),
});

describe('expenses and the overview', () => {
  const expense = {
    name: 'Pronájem chaty',
    amountMinor: 200_000,
    paidOn: '2026-10-02',
    note: 'Záloha',
  };

  it('follows the check example', async () => {
    const organization = await createOrganization(prisma);
    await subscribePremium(prisma, organization.id);
    const created = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [{ ...T1, priceMinor: 800_000 }],
    });
    const registration = await createRegistration(prisma, {
      event: created.event,
      terms: [{ term: created.terms[0], status: 'confirmed' }],
    });
    await createPayment(prisma, {
      registration,
      recordedById: organization.ownerId,
      amountMinor: 500_000,
    });
    const path = `organizations/${organization.id}/events/${created.event.id}`;
    await call(
      'POST',
      organization.ownerId,
      `${path}/registrations/${registration.id}/refunds`,
      refund(50_000),
    );
    await call(
      'POST',
      organization.ownerId,
      `${path}/expenses`,
      submitted(expense),
    );
    const { status, body } = await call(
      'GET',
      organization.ownerId,
      `${path}/economy`,
    );
    expect(status).toBe(200);
    expect(body.summary).toMatchObject({
      expectedIncomeMinor: 800_000,
      receivedMinor: 500_000,
      refundedMinor: 50_000,
      actualIncomeMinor: 450_000,
      expensesMinor: 200_000,
      expectedResultMinor: 600_000,
      actualBalanceMinor: 250_000,
    });
    expect(body.expenses).toHaveLength(1);
  });

  it('shows an empty event as zeros and a negative result with its sign', async () => {
    const organization = await createOrganization(prisma);
    await subscribePremium(prisma, organization.id);
    const created = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [T1],
    });
    const path = `organizations/${organization.id}/events/${created.event.id}`;
    const empty = await call('GET', organization.ownerId, `${path}/economy`);
    expect(empty.body.summary.actualBalanceMinor).toBe(0);
    expect(empty.body.expenses).toEqual([]);
    await call(
      'POST',
      organization.ownerId,
      `${path}/expenses`,
      submitted(expense),
    );
    const after = await call('GET', organization.ownerId, `${path}/economy`);
    expect(after.body.summary.actualBalanceMinor).toBe(-200_000);
    expect(after.body.summary.expectedResultMinor).toBe(-200_000);
  });

  it('validates, changes and removes an expense, saving nothing when invalid', async () => {
    const f = await fixture(0);
    const path = `${f.eventPath}/expenses`;
    for (const bad of [
      { ...expense, name: '   ' },
      { ...expense, amountMinor: -5 },
      { ...expense, amountMinor: 10.5 },
      { ...expense, paidOn: '2026-13-40' },
    ]) {
      expect((await call('POST', f.ownerId, path, submitted(bad))).status).toBe(
        400,
      );
    }
    const future = await call('POST', f.ownerId, path, {
      ...submitted(expense),
      paidOn: '2999-01-01',
    });
    expect(future.body.code).toBe('paid_on_future');
    expect(
      await prisma.eventExpense.count({ where: { eventId: f.eventId } }),
    ).toBe(0);

    const created = await call('POST', f.ownerId, path, submitted(expense));
    expect(created.status).toBe(201);
    const changed = await call('PUT', f.ownerId, `${path}/${created.body.id}`, {
      ...expense,
      amountMinor: 250_000,
    });
    expect(changed.body.amountMinor).toBe(250_000);
    expect(
      (await call('DELETE', f.ownerId, `${path}/${created.body.id}`)).status,
    ).toBe(204);
    expect(
      await prisma.eventExpense.count({ where: { eventId: f.eventId } }),
    ).toBe(0);
  });

  it('keeps events and organizations apart', async () => {
    const a = await fixture();
    const b = await fixture();
    await call(
      'POST',
      a.ownerId,
      `${a.eventPath}/expenses`,
      submitted(expense),
    );
    const mine = await call('GET', b.ownerId, `${b.eventPath}/economy`);
    expect(mine.body.expenses).toEqual([]);
    expect(
      (await call('GET', b.ownerId, `${a.eventPath}/economy`)).status,
    ).toBe(404);
    expect(
      (
        await call(
          'POST',
          b.ownerId,
          `${a.eventPath}/expenses`,
          submitted(expense),
        )
      ).status,
    ).toBe(404);
    const stored = await prisma.eventExpense.findFirstOrThrow({
      where: { eventId: a.eventId },
    });
    expect(
      (await call('DELETE', b.ownerId, `${a.eventPath}/expenses/${stored.id}`))
        .status,
    ).toBe(404);
  });
});

describe('the economy needs Premium', () => {
  const expense = {
    name: 'Pronájem',
    amountMinor: 25_000,
    paidOn: '2026-10-05',
  };

  it('refuses every route in Free and leaves the refunds open', async () => {
    const f = await fixture(100_000, { isPremium: false });
    const expenses = `${f.eventPath}/expenses`;
    const calls = [
      await call('GET', f.ownerId, `${f.eventPath}/economy`),
      await call('POST', f.ownerId, expenses, submitted(expense)),
      await call('PUT', f.ownerId, `${expenses}/${randomUUID()}`, expense),
      await call('DELETE', f.ownerId, `${expenses}/${randomUUID()}`),
    ];
    for (const { status, body } of calls) {
      expect(status).toBe(403);
      expect(body).toMatchObject({
        code: 'premium_required',
        feature: 'economics',
      });
    }
    expect(
      await prisma.eventExpense.count({ where: { eventId: f.eventId } }),
    ).toBe(0);
    expect(
      (await call('POST', f.ownerId, f.refunds, refund(10_000))).status,
    ).toBe(201);
  });

  it('keeps the expenses while Premium is over and shows them again', async () => {
    const f = await fixture();
    const overview = (): Promise<Call> =>
      call('GET', f.ownerId, `${f.eventPath}/economy`);
    await call(
      'POST',
      f.ownerId,
      `${f.eventPath}/expenses`,
      submitted(expense),
    );
    await prisma.organizationSubscription.updateMany({
      where: { organizationId: f.organizationId },
      data: { endsAt: new Date(Date.now() - 1000) },
    });
    expect((await overview()).status).toBe(403);
    await prisma.organizationSubscription.updateMany({
      where: { organizationId: f.organizationId },
      data: { endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });
    const again = await overview();
    expect(again.status).toBe(200);
    expect(again.body.summary.expensesMinor).toBe(25_000);
  });

  it('keeps a foreign event missing for a caller with Premium of their own', async () => {
    const [own, other] = [await fixture(), await fixture()];
    const { status } = await call(
      'GET',
      own.ownerId,
      `${other.eventPath}/economy`,
    );
    expect(status).toBe(404);
  });
});

describe('a repeated expense submission', () => {
  const expense = {
    name: 'Doprava',
    amountMinor: 100_000,
    paidOn: '2026-10-05',
  };

  it('saves one expense, also when the repeats run at once', async () => {
    const f = await fixture();
    const path = `${f.eventPath}/expenses`;
    const input = submitted(expense);
    const results = await Promise.all(
      Array.from({ length: 4 }, () => call('POST', f.ownerId, path, input)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 201]);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect(
      await prisma.eventExpense.count({ where: { eventId: f.eventId } }),
    ).toBe(1);
  });

  it('refuses the key with other values', async () => {
    const f = await fixture();
    const path = `${f.eventPath}/expenses`;
    const input = submitted(expense);
    await call('POST', f.ownerId, path, input);
    const changed = { ...input, amountMinor: 1 };
    const reused = await call('POST', f.ownerId, path, changed);
    expect(reused.status).toBe(409);
    expect(reused.body.code).toBe('submission_key_reused');
  });
});

describe('the outstanding amount', () => {
  it('adds the debts and ignores the money of others', async () => {
    const f = await fixture(40_000);
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: f.eventId },
      include: { terms: true },
    });
    const overpaid = await createRegistration(prisma, {
      event,
      terms: [{ term: event.terms[0], status: 'confirmed' }],
    });
    await createPayment(prisma, {
      registration: overpaid,
      recordedById: f.ownerId,
      amountMinor: 250_000,
    });
    const { body } = await call('GET', f.ownerId, `${f.eventPath}/economy`);
    expect(body.summary.outstandingMinor).toBe(60_000);
  });
});
