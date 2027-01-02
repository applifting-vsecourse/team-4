import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { SubscriptionPlan } from '@/generated/prisma/client';
import { EntitlementsController } from '@/modules/plans/controllers/entitlements.controller';
import { SubscriptionPurchasesController } from '@/modules/plans/controllers/subscription-purchases.controller';
import { periodEnd } from '@/modules/plans/domain/calendar-period';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import { FreeLimitsRepository } from '@/modules/plans/repositories/free-limits.repository';
import { SubscriptionPurchasesRepository } from '@/modules/plans/repositories/subscription-purchases.repository';
import { SubscriptionsRepository } from '@/modules/plans/repositories/subscriptions.repository';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';
import { SubscriptionPurchasesService } from '@/modules/plans/services/subscription-purchases.service';
import { createEvent, createOrganization } from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// Activation, renewal and change of interval of the organization's
// subscription with a simulated payment (#651, #655) against a real database:
// one purchase per confirmation, one period per succeeded payment, renewals
// and changes that continue the paid time and the owner's scope. The BetterAuth session is replaced by the `x-test-user`
// header. Needs a migrated Postgres: `pnpm backend test:db`.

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
    controllers: [EntitlementsController, SubscriptionPurchasesController],
    providers: [
      EntitlementsService,
      SubscriptionsRepository,
      FreeLimitsService,
      FreeLimitsRepository,
      SubscriptionPurchasesService,
      SubscriptionPurchasesRepository,
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

afterAll(() => app.close());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Reply = { status: number; body: any };

const request = async (
  method: 'GET' | 'POST',
  path: string,
  userId: string,
  body?: unknown,
): Promise<Reply> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    method,
    headers: { 'x-test-user': userId, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const DAY = 24 * 60 * 60 * 1000;
const fromNow = (days: number): Date => new Date(Date.now() + days * DAY);

const setUp = async (): Promise<{
  organizationId: string;
  ownerId: string;
  path: string;
}> => {
  const organization = await createOrganization(prisma);
  return {
    organizationId: organization.id,
    ownerId: organization.ownerId,
    path: `organizations/${organization.id}/plan`,
  };
};

const subscribe = (
  organizationId: string,
  plan: SubscriptionPlan,
  startsAt: Date,
  endsAt: Date,
): Promise<unknown> =>
  prisma.organizationSubscription.create({
    data: { organizationId, plan, startsAt, endsAt },
  });

const periodsOf = (organizationId: string): Promise<SubscriptionPeriod[]> =>
  prisma.organizationSubscription.findMany({
    where: { organizationId },
    orderBy: { startsAt: 'asc' },
    select: { plan: true, startsAt: true, endsAt: true },
  });

const start = (
  path: string,
  ownerId: string,
  plan: SubscriptionPlan,
  submissionKey = randomUUID(),
): Promise<Reply> =>
  request('POST', `${path}/purchases`, ownerId, { plan, submissionKey });

const pay = (
  path: string,
  ownerId: string,
  purchaseId: string,
  outcome: 'succeeded' | 'failed',
): Promise<Reply> =>
  request('POST', `${path}/purchases/${purchaseId}/payment`, ownerId, {
    outcome,
  });

describe('purchase options', () => {
  it('offers both plans as an activation in Free', async () => {
    const { ownerId, path } = await setUp();
    const { status, body } = await request('GET', `${path}/options`, ownerId);
    expect(status).toBe(200);
    expect(body.paidUntil).toBeNull();
    expect(body.options).toEqual([
      expect.objectContaining({
        plan: 'monthly',
        amountMinor: 39_900,
        kind: 'activation',
      }),
      expect.objectContaining({
        plan: 'yearly',
        amountMinor: 159_900,
        kind: 'activation',
      }),
    ]);
    const yearly = body.options[1];
    expect(yearly.endsAt).toBe(
      periodEnd(new Date(yearly.startsAt), 'yearly').toISOString(),
    );
  });

  it('offers the renewal of a running plan and the change to the other, from where it ends', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const endsAt = fromNow(5);
    await subscribe(organizationId, 'monthly', fromNow(-25), endsAt);
    const { body } = await request('GET', `${path}/options`, ownerId);
    expect(body).toEqual({
      paidUntil: endsAt.toISOString(),
      scheduledChange: null,
      options: [
        {
          plan: 'monthly',
          amountMinor: 39_900,
          kind: 'renewal',
          startsAt: endsAt.toISOString(),
          endsAt: periodEnd(endsAt, 'monthly').toISOString(),
        },
        {
          plan: 'yearly',
          amountMinor: 159_900,
          kind: 'change',
          startsAt: endsAt.toISOString(),
          endsAt: periodEnd(endsAt, 'yearly').toISOString(),
        },
      ],
    });
  });

  it('offers nothing and shows the change while one is scheduled', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const endsAt = fromNow(5);
    await subscribe(organizationId, 'monthly', fromNow(-25), endsAt);
    await subscribe(
      organizationId,
      'yearly',
      endsAt,
      periodEnd(endsAt, 'yearly'),
    );
    const { body } = await request('GET', `${path}/options`, ownerId);
    expect(body).toEqual({
      paidUntil: periodEnd(endsAt, 'yearly').toISOString(),
      scheduledChange: {
        plan: 'yearly',
        startsAt: endsAt.toISOString(),
        endsAt: periodEnd(endsAt, 'yearly').toISOString(),
      },
      options: [],
    });
  });

  it('is unavailable for a foreign organization', async () => {
    const { path } = await setUp();
    const stranger = await setUp();
    expect(
      (await request('GET', `${path}/options`, stranger.ownerId)).status,
    ).toBe(404);
  });
});

describe('confirming the summary', () => {
  it('starts a pending purchase that grants nothing yet', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const { status, body } = await start(path, ownerId, 'yearly');
    expect(status).toBe(201);
    expect(body).toMatchObject({
      organizationId,
      plan: 'yearly',
      amountMinor: 159_900,
      status: 'pending',
      completedAt: null,
      period: { kind: 'activation' },
    });
    expect(await periodsOf(organizationId)).toEqual([]);
    expect((await request('GET', path, ownerId)).body.tier).toBe('free');
  });

  it('returns the same purchase for a repeated key', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const key = randomUUID();
    const first = await start(path, ownerId, 'monthly', key);
    const again = await start(path, ownerId, 'monthly', key);
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(first.body.id);
    expect(
      await prisma.subscriptionPurchase.count({ where: { organizationId } }),
    ).toBe(1);
  });

  it('creates one purchase for a key sent twice at once', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const key = randomUUID();
    const replies = await Promise.all([
      start(path, ownerId, 'monthly', key),
      start(path, ownerId, 'monthly', key),
    ]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 201]);
    expect(replies[0].body.id).toBe(replies[1].body.id);
    expect(
      await prisma.subscriptionPurchase.count({ where: { organizationId } }),
    ).toBe(1);
  });

  it('refuses a key reused with another plan', async () => {
    const { ownerId, path } = await setUp();
    const key = randomUUID();
    await start(path, ownerId, 'monthly', key);
    const reply = await start(path, ownerId, 'yearly', key);
    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe('submission_key_reused');
  });

  it('refuses both plans while a change is scheduled', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const endsAt = fromNow(20);
    await subscribe(organizationId, 'monthly', fromNow(-10), endsAt);
    await subscribe(
      organizationId,
      'yearly',
      endsAt,
      periodEnd(endsAt, 'yearly'),
    );
    for (const plan of ['monthly', 'yearly'] as const) {
      const reply = await start(path, ownerId, plan);
      expect(reply.status).toBe(409);
      expect(reply.body.code).toBe('plan_change_scheduled');
    }
    expect(
      await prisma.subscriptionPurchase.count({ where: { organizationId } }),
    ).toBe(0);
  });

  it('rejects an unknown plan', async () => {
    const { ownerId, path } = await setUp();
    const reply = await request('POST', `${path}/purchases`, ownerId, {
      plan: 'lifetime',
      submissionKey: randomUUID(),
    });
    expect(reply.status).toBe(400);
  });

  it('keeps a foreign organization and its purchases unavailable', async () => {
    const { ownerId, path } = await setUp();
    const stranger = await setUp();
    expect((await start(path, stranger.ownerId, 'monthly')).status).toBe(404);
    const { body } = await start(path, ownerId, 'monthly');
    expect(
      (await request('GET', `${path}/purchases/${body.id}`, stranger.ownerId))
        .status,
    ).toBe(404);
    expect(
      (await pay(path, stranger.ownerId, body.id, 'succeeded')).status,
    ).toBe(404);
    // The stranger's own organization with this purchase id.
    expect(
      (await pay(stranger.path, stranger.ownerId, body.id, 'succeeded')).status,
    ).toBe(404);
  });
});

describe('the simulated payment', () => {
  it('activates from the successful payment for a calendar period', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const { body: purchase } = await start(path, ownerId, 'monthly');
    const { status, body } = await pay(path, ownerId, purchase.id, 'succeeded');
    expect(status).toBe(200);
    expect(body).toMatchObject({
      status: 'succeeded',
      period: { kind: 'activation' },
    });
    const [period] = await periodsOf(organizationId);
    expect(period.startsAt.toISOString()).toBe(body.completedAt);
    expect(period.endsAt).toEqual(periodEnd(period.startsAt, 'monthly'));

    const plan = await request('GET', path, ownerId);
    expect(plan.body).toMatchObject({
      tier: 'premium',
      subscription: { plan: 'monthly', endsAt: period.endsAt.toISOString() },
    });
  });

  it('covers every event of the organization', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const { event } = await createEvent(prisma, { organizationId });
    const eventPlan = `organizations/${organizationId}/events/${event.id}/plan`;
    expect((await request('GET', eventPlan, ownerId)).body.tier).toBe('free');
    const { body: purchase } = await start(path, ownerId, 'yearly');
    await pay(path, ownerId, purchase.id, 'succeeded');
    expect((await request('GET', eventPlan, ownerId)).body).toMatchObject({
      tier: 'premium',
      features: [
        'room_proposals',
        'transport_lists',
        'meal_reports',
        'economics',
      ],
    });
  });

  it('answers a repeated payment with the same result and one period', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const { body: purchase } = await start(path, ownerId, 'yearly');
    const first = await pay(path, ownerId, purchase.id, 'succeeded');
    const again = await pay(path, ownerId, purchase.id, 'succeeded');
    const other = await pay(path, ownerId, purchase.id, 'failed');
    expect(again.body).toEqual(first.body);
    expect(other.body).toEqual(first.body);
    expect(await periodsOf(organizationId)).toHaveLength(1);
    expect(
      (await request('GET', `${path}/purchases/${purchase.id}`, ownerId)).body,
    ).toEqual(first.body);
  });

  it('adds one period for one purchase paid twice at once', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const { body: purchase } = await start(path, ownerId, 'monthly');
    const replies = await Promise.all([
      pay(path, ownerId, purchase.id, 'succeeded'),
      pay(path, ownerId, purchase.id, 'succeeded'),
    ]);
    expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
    expect(await periodsOf(organizationId)).toHaveLength(1);
  });

  it('keeps the plan after a failed payment, and failed stays failed', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const endsAt = fromNow(3);
    await subscribe(organizationId, 'monthly', fromNow(-27), endsAt);
    const { body: purchase } = await start(path, ownerId, 'monthly');
    const failed = await pay(path, ownerId, purchase.id, 'failed');
    expect(failed.body).toMatchObject({ status: 'failed', period: null });
    expect((await pay(path, ownerId, purchase.id, 'succeeded')).body).toEqual(
      failed.body,
    );
    const periods = await periodsOf(organizationId);
    expect(periods).toHaveLength(1);
    expect(periods[0].endsAt).toEqual(endsAt);
    expect((await request('GET', path, ownerId)).body.tier).toBe('premium');
  });

  it('renews a running plan from its end, so no paid time is lost', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const endsAt = fromNow(4);
    await subscribe(organizationId, 'monthly', fromNow(-26), endsAt);
    const { body: purchase } = await start(path, ownerId, 'monthly');
    expect(purchase.period).toEqual({
      kind: 'renewal',
      startsAt: endsAt.toISOString(),
      endsAt: periodEnd(endsAt, 'monthly').toISOString(),
    });
    const { body } = await pay(path, ownerId, purchase.id, 'succeeded');
    expect(body.period).toEqual(purchase.period);
    const periods = await periodsOf(organizationId);
    expect(periods).toHaveLength(2);
    expect(periods[0].endsAt).toEqual(endsAt);
    expect(periods[1].startsAt).toEqual(endsAt);
    expect(
      (await request('GET', `${path}/options`, ownerId)).body.paidUntil,
    ).toBe(periods[1].endsAt.toISOString());
  });

  it('renews after the end from the payment, without covering the gap', async () => {
    const { organizationId, ownerId, path } = await setUp();
    await subscribe(organizationId, 'yearly', fromNow(-400), fromNow(-35));
    const { body: purchase } = await start(path, ownerId, 'yearly');
    const { body } = await pay(path, ownerId, purchase.id, 'succeeded');
    expect(body.period.kind).toBe('activation');
    expect(body.period.startsAt).toBe(body.completedAt);
  });

  it('chains two purchases of one organization paid at once', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const first = await start(path, ownerId, 'monthly');
    const second = await start(path, ownerId, 'monthly');
    const replies = await Promise.all([
      pay(path, ownerId, first.body.id, 'succeeded'),
      pay(path, ownerId, second.body.id, 'succeeded'),
    ]);
    expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
    expect(replies.map((reply) => reply.body.period.kind).sort()).toEqual([
      'activation',
      'renewal',
    ]);
    const periods = await periodsOf(organizationId);
    expect(periods).toHaveLength(2);
    expect(periods[1].startsAt).toEqual(periods[0].endsAt);
  });

  it('turns a pending activation into a change once another plan runs', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const yearly = await start(path, ownerId, 'yearly');
    const monthly = await start(path, ownerId, 'monthly');
    await pay(path, ownerId, monthly.body.id, 'succeeded');
    const { body } = await pay(path, ownerId, yearly.body.id, 'succeeded');
    const periods = await periodsOf(organizationId);
    expect(body.period).toEqual({
      kind: 'change',
      startsAt: periods[0].endsAt.toISOString(),
      endsAt: periods[1].endsAt.toISOString(),
    });
  });
});

describe('changing the interval', () => {
  for (const [from, to] of [
    ['monthly', 'yearly'],
    ['yearly', 'monthly'],
  ] as const) {
    it(`schedules ${to} where ${from} ends and keeps ${from} until then`, async () => {
      const { organizationId, ownerId, path } = await setUp();
      const endsAt = fromNow(3);
      await subscribe(organizationId, from, fromNow(-20), endsAt);
      const { body: purchase } = await start(path, ownerId, to);
      expect(purchase).toMatchObject({
        plan: to,
        amountMinor: to === 'yearly' ? 159_900 : 39_900,
        period: {
          kind: 'change',
          startsAt: endsAt.toISOString(),
          endsAt: periodEnd(endsAt, to).toISOString(),
        },
      });

      const { body } = await pay(path, ownerId, purchase.id, 'succeeded');

      expect(body).toMatchObject({
        status: 'succeeded',
        period: purchase.period,
      });
      expect(await periodsOf(organizationId)).toEqual([
        { plan: from, startsAt: expect.any(Date), endsAt },
        { plan: to, startsAt: endsAt, endsAt: periodEnd(endsAt, to) },
      ]);
      const plan = (await request('GET', path, ownerId)).body;
      expect(plan.subscription.plan).toBe(from);
      expect(
        (await request('GET', `${path}/purchases/${purchase.id}`, ownerId)).body
          .period.kind,
      ).toBe('change');
    });
  }

  it('starts the new plan exactly where the old one ends', async () => {
    const { organizationId, ownerId } = await setUp();
    const endsAt = fromNow(3);
    await subscribe(organizationId, 'monthly', fromNow(-20), endsAt);
    await subscribe(
      organizationId,
      'yearly',
      endsAt,
      periodEnd(endsAt, 'yearly'),
    );
    const purchases = app.get(SubscriptionPurchasesService);
    const planAt = async (at: Date): Promise<SubscriptionPlan | null> => {
      const entitlement = await app
        .get(EntitlementsService)
        .ofOrganization(organizationId, ownerId, at);
      return entitlement.tier === 'premium'
        ? entitlement.subscription.plan
        : null;
    };
    const before = new Date(endsAt.getTime() - 1);

    expect(await planAt(before)).toBe('monthly');
    expect(await planAt(endsAt)).toBe('yearly');
    expect(
      (await purchases.options(organizationId, ownerId, before)).options,
    ).toEqual([]);
    // Once it starts, the new plan renews and changes like any other.
    const started = await purchases.options(organizationId, ownerId, endsAt);
    expect(started.scheduledChange).toBeNull();
    expect(started.options.map(({ plan, kind }) => [plan, kind])).toEqual([
      ['monthly', 'change'],
      ['yearly', 'renewal'],
    ]);
  });

  it('keeps the current plan after a failed payment and lets it be retried', async () => {
    const { organizationId, ownerId, path } = await setUp();
    await subscribe(organizationId, 'monthly', fromNow(-20), fromNow(3));
    const failed = await start(path, ownerId, 'yearly');
    await pay(path, ownerId, failed.body.id, 'failed');
    expect(await periodsOf(organizationId)).toHaveLength(1);
    expect(
      (await request('GET', `${path}/options`, ownerId)).body.scheduledChange,
    ).toBeNull();

    const retry = await start(path, ownerId, 'yearly');
    expect((await pay(path, ownerId, retry.body.id, 'succeeded')).status).toBe(
      200,
    );
    expect(await periodsOf(organizationId)).toHaveLength(2);
  });

  it('adds one period for a change paid twice, at once or again', async () => {
    const { organizationId, ownerId, path } = await setUp();
    await subscribe(organizationId, 'monthly', fromNow(-20), fromNow(3));
    const { body: purchase } = await start(path, ownerId, 'yearly');
    const replies = await Promise.all([
      pay(path, ownerId, purchase.id, 'succeeded'),
      pay(path, ownerId, purchase.id, 'succeeded'),
    ]);
    const again = await pay(path, ownerId, purchase.id, 'failed');
    expect([...replies, again].map((reply) => reply.status)).toEqual([
      200, 200, 200,
    ]);
    expect(again.body).toEqual(replies[0].body);
    expect(await periodsOf(organizationId)).toHaveLength(2);
  });

  it('refuses a pending renewal of the old plan once a change is paid', async () => {
    const { organizationId, ownerId, path } = await setUp();
    await subscribe(organizationId, 'monthly', fromNow(-20), fromNow(3));
    const renewal = await start(path, ownerId, 'monthly');
    const change = await start(path, ownerId, 'yearly');
    await pay(path, ownerId, change.body.id, 'succeeded');

    const reply = await pay(path, ownerId, renewal.body.id, 'succeeded');

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe('plan_change_scheduled');
    expect((await periodsOf(organizationId)).map(({ plan }) => plan)).toEqual([
      'monthly',
      'yearly',
    ]);
    expect(
      (await request('GET', `${path}/purchases/${renewal.body.id}`, ownerId))
        .body,
    ).toMatchObject({ status: 'pending', period: null });
  });

  it('lets only one of a renewal and a change paid at once follow the paid time', async () => {
    const { organizationId, ownerId, path } = await setUp();
    await subscribe(organizationId, 'monthly', fromNow(-20), fromNow(3));
    const renewal = await start(path, ownerId, 'monthly');
    const change = await start(path, ownerId, 'yearly');
    const replies = await Promise.all([
      pay(path, ownerId, renewal.body.id, 'succeeded'),
      pay(path, ownerId, change.body.id, 'succeeded'),
    ]);
    const periods = await periodsOf(organizationId);
    // The renewal first is followed by the change; the change first refuses the renewal.
    if (replies[0].status === 200) {
      expect(replies[1].status).toBe(200);
      expect(periods.map(({ plan }) => plan)).toEqual([
        'monthly',
        'monthly',
        'yearly',
      ]);
    } else {
      expect(replies.map((reply) => reply.status)).toEqual([409, 200]);
      expect(periods.map(({ plan }) => plan)).toEqual(['monthly', 'yearly']);
    }
  });
});

describe('constraints', () => {
  const purchase = async (
    data: Partial<{
      status: 'pending' | 'succeeded' | 'failed';
      completedAt: Date | null;
      amountMinor: number;
    }>,
  ): Promise<unknown> => {
    const { organizationId, ownerId } = await setUp();
    return prisma.subscriptionPurchase.create({
      data: {
        organizationId,
        createdById: ownerId,
        submissionKey: randomUUID(),
        plan: 'monthly',
        amountMinor: 39_900,
        ...data,
      },
    });
  };

  it('rejects a succeeded purchase without its period', async () => {
    await expect(
      purchase({ status: 'succeeded', completedAt: new Date() }),
    ).rejects.toThrow();
  });

  it('rejects a completed purchase without its moment, and a pending one with it', async () => {
    await expect(purchase({ status: 'failed' })).rejects.toThrow();
    await expect(purchase({ completedAt: new Date() })).rejects.toThrow();
  });

  it('rejects a purchase without a price', async () => {
    await expect(purchase({ amountMinor: 0 })).rejects.toThrow();
  });
});

describe('automatic room proposals missed in Free', () => {
  const TERMS = [
    { startDate: '2027-07-01', endDate: '2027-07-07' },
    { startDate: '2027-07-08', endDate: '2027-07-14' },
    { startDate: '2027-07-15', endDate: '2027-07-21' },
    { startDate: '2027-07-22', endDate: '2027-07-28' },
  ];

  type Proposed = { layoutVersion: number; appliedAt?: number };

  /** One term per entry, at layout version 2, with its last proposal. */
  const eventWith = async (
    organizationId: string,
    isAutomatic: boolean,
    proposals: (Proposed | null)[],
  ): Promise<string[]> => {
    const { event, terms } = await createEvent(prisma, {
      organizationId,
      terms: TERMS.slice(0, proposals.length),
    });
    await prisma.event.update({
      where: { id: event.id },
      data: { isRoomProposalAutomatic: isAutomatic },
    });
    const { ownerId } = await prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });
    for (const [index, proposed] of proposals.entries()) {
      const termId = terms[index].id;
      await prisma.accommodationTermState.create({
        data: { termId, eventId: event.id, layoutVersion: 2 },
      });
      if (!proposed) continue;
      const proposal = await prisma.accommodationRoomProposal.create({
        data: {
          eventId: event.id,
          termId,
          status: 'solved',
          solverVersion: 'test',
          input: {},
          result: {},
          layoutVersion: proposed.layoutVersion,
          startedAt: new Date(),
          finishedAt: new Date(),
        },
      });
      if (proposed.appliedAt === undefined) continue;
      await prisma.roomProposalApplication.create({
        data: {
          eventId: event.id,
          termId,
          proposalId: proposal.id,
          submissionKey: randomUUID(),
          actorId: ownerId,
          added: 0,
          moved: 0,
          removed: 0,
          layoutVersion: proposed.appliedAt,
        },
      });
    }
    return terms.map((term) => term.id);
  };

  const isDue = async (termId: string): Promise<boolean> => {
    const state = await prisma.accommodationTermState.findUniqueOrThrow({
      where: { termId },
    });
    return state.proposalDueAt !== null;
  };

  const buy = async (
    path: string,
    ownerId: string,
    outcome: 'succeeded' | 'failed' = 'succeeded',
  ): Promise<void> => {
    const purchase = await start(path, ownerId, 'monthly');
    const paid = await pay(path, ownerId, purchase.body.id, outcome);
    expect(paid.body.status).toBe(outcome);
  };

  it('schedules the terms whose proposal is missing or outdated, and no others', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const [missing, outdated, current, applied] = await eventWith(
      organizationId,
      true,
      [
        null,
        { layoutVersion: 1 },
        { layoutVersion: 2 },
        { layoutVersion: 1, appliedAt: 2 },
      ],
    );
    const [manual] = await eventWith(organizationId, false, [null]);
    const other = await setUp();
    const [foreign] = await eventWith(other.organizationId, true, [null]);

    await buy(path, ownerId);

    expect(await isDue(missing)).toBe(true);
    expect(await isDue(outdated)).toBe(true);
    expect(await isDue(current)).toBe(false);
    expect(await isDue(applied)).toBe(false);
    expect(await isDue(manual)).toBe(false);
    expect(await isDue(foreign)).toBe(false);
  });

  it('schedules nothing after a failed payment or a renewal', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const [termId] = await eventWith(organizationId, true, [null]);

    await buy(path, ownerId, 'failed');
    expect(await isDue(termId)).toBe(false);

    // While Premium runs, nothing was dropped.
    await subscribe(organizationId, 'monthly', fromNow(-25), fromNow(5));
    await buy(path, ownerId);
    expect(await isDue(termId)).toBe(false);
  });

  it('keeps the time and the author of a proposal already scheduled', async () => {
    const { organizationId, ownerId, path } = await setUp();
    const [termId] = await eventWith(organizationId, true, [null]);
    const proposalDueAt = fromNow(1);
    await prisma.accommodationTermState.update({
      where: { termId },
      data: { proposalDueAt, proposalRequestedById: ownerId },
    });

    await buy(path, ownerId);

    expect(
      await prisma.accommodationTermState.findUniqueOrThrow({
        where: { termId },
      }),
    ).toMatchObject({ proposalDueAt, proposalRequestedById: ownerId });
  });
});
