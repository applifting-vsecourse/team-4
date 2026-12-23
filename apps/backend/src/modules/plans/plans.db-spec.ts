import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  Event,
  Organization,
  OrganizationSubscription,
  ParticipationStatus,
  SubscriptionPlan,
} from '@/generated/prisma/client';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { EntitlementsController } from '@/modules/plans/controllers/entitlements.controller';
import { FreeLimitsRepository } from '@/modules/plans/repositories/free-limits.repository';
import { SubscriptionsRepository } from '@/modules/plans/repositories/subscriptions.repository';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';
import {
  createEvent,
  createOrganization,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// Plans and entitlements (#649) against a real database: what a stored period
// grants, the owner's scope and the constraints that keep periods valid. The
// BetterAuth session is replaced by the `x-test-user` header. Needs a migrated
// Postgres: `pnpm backend test:db`.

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
let entitlements: EntitlementsService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [EntitlementsController],
    providers: [
      EntitlementsService,
      SubscriptionsRepository,
      FreeLimitsService,
      FreeLimitsRepository,
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
  entitlements = app.get(EntitlementsService);
});

afterAll(() => app.close());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Reply = { status: number; body: any };

const get = async (path: string, userId: string): Promise<Reply> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    headers: { 'x-test-user': userId },
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const DAY = 24 * 60 * 60 * 1000;
const fromNow = (days: number): Date => new Date(Date.now() + days * DAY);

type Setup = {
  organization: Organization;
  event: Event;
  ownerId: string;
  orgPath: string;
  eventPath: string;
  scope: EventScope;
};

const setUp = async (): Promise<Setup> => {
  const organization = await createOrganization(prisma);
  const { event } = await createEvent(prisma, {
    organizationId: organization.id,
  });
  return {
    organization,
    event,
    ownerId: organization.ownerId,
    orgPath: `organizations/${organization.id}`,
    eventPath: `organizations/${organization.id}/events/${event.id}`,
    scope: {
      organizationId: organization.id,
      ownerId: organization.ownerId,
      eventId: event.id,
    },
  };
};

const subscribe = (
  organizationId: string,
  plan: SubscriptionPlan,
  startsAt: Date,
  endsAt: Date,
): Promise<OrganizationSubscription> =>
  prisma.organizationSubscription.create({
    data: { organizationId, plan, startsAt, endsAt },
  });

const FREE = {
  tier: 'free',
  subscription: null,
  features: [],
  limits: { events: 3, confirmedParticipantsPerEvent: 25 },
};

/** Nothing counted yet: the factory's events were not created in Free. */
const UNUSED = { events: 0 };
const UNUSED_EVENT = { events: 0, confirmedParticipants: 0 };

describe('reading the plan', () => {
  it('is Free without a stored period, for the organization and its event', async () => {
    const { ownerId, orgPath, eventPath } = await setUp();
    expect(await get(`${orgPath}/plan`, ownerId)).toEqual({
      status: 200,
      body: { ...FREE, usage: UNUSED },
    });
    expect(await get(`${eventPath}/plan`, ownerId)).toEqual({
      status: 200,
      body: { ...FREE, usage: UNUSED_EVENT },
    });
  });

  it.each(['monthly', 'yearly'] as const)(
    'gives every event of the organization the same Premium with a current %s period',
    async (plan) => {
      const { organization, ownerId, orgPath, eventPath } = await setUp();
      const other = await createEvent(prisma, {
        organizationId: organization.id,
      });
      const startsAt = fromNow(-1);
      const endsAt = fromNow(plan === 'monthly' ? 29 : 364);
      await subscribe(organization.id, plan, startsAt, endsAt);

      const premium = {
        tier: 'premium',
        subscription: {
          plan,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
        },
        features: [
          'room_proposals',
          'transport_lists',
          'meal_reports',
          'economics',
        ],
        limits: null,
      };
      expect((await get(`${orgPath}/plan`, ownerId)).body).toEqual({
        ...premium,
        usage: UNUSED,
      });
      expect((await get(`${eventPath}/plan`, ownerId)).body).toEqual({
        ...premium,
        usage: UNUSED_EVENT,
      });
      expect(
        (await get(`${orgPath}/events/${other.event.id}/plan`, ownerId)).body,
      ).toEqual({ ...premium, usage: UNUSED_EVENT });
    },
  );

  it('grants nothing for a scheduled or an ended period', async () => {
    const { organization, ownerId, eventPath } = await setUp();
    await subscribe(organization.id, 'monthly', fromNow(-60), fromNow(-30));
    await subscribe(organization.id, 'yearly', fromNow(1), fromNow(366));
    expect((await get(`${eventPath}/plan`, ownerId)).body).toEqual({
      ...FREE,
      usage: UNUSED_EVENT,
    });
  });

  it('includes the start and excludes the end of a stored period', async () => {
    const { organization, scope } = await setUp();
    const startsAt = new Date('2027-01-31T10:00:00Z');
    const endsAt = new Date('2027-02-28T10:00:00Z');
    await subscribe(organization.id, 'monthly', startsAt, endsAt);
    const tierAt = async (at: Date): Promise<string> =>
      (await entitlements.ofEvent(scope, at)).tier;
    expect(await tierAt(new Date(startsAt.getTime() - 1))).toBe('free');
    expect(await tierAt(startsAt)).toBe('premium');
    expect(await tierAt(new Date(endsAt.getTime() - 1))).toBe('premium');
    expect(await tierAt(endsAt)).toBe('free');
  });

  it('keeps one organization’s Premium from another and hides foreign ones', async () => {
    const paid = await setUp();
    const free = await setUp();
    await subscribe(paid.organization.id, 'yearly', fromNow(-1), fromNow(30));

    expect((await get(`${free.eventPath}/plan`, free.ownerId)).body).toEqual({
      ...FREE,
      usage: UNUSED_EVENT,
    });
    // The paid organization's plan and event are not readable by another owner.
    expect((await get(`${paid.orgPath}/plan`, free.ownerId)).status).toBe(404);
    expect((await get(`${paid.eventPath}/plan`, free.ownerId)).status).toBe(
      404,
    );
    // Its own organization in the path does not make a foreign event its own.
    expect(
      (await get(`${free.orgPath}/events/${paid.event.id}/plan`, free.ownerId))
        .status,
    ).toBe(404);
    await expect(
      entitlements.requireFeature(
        { ...free.scope, eventId: paid.event.id },
        'economics',
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('shows the events counted in Free and the distinct confirmed people of the event', async () => {
    const { organization, event, ownerId, orgPath, eventPath } = await setUp();
    const created = await createEvent(prisma, {
      organizationId: organization.id,
      terms: [
        {
          label: 'T1',
          startDate: '2027-07-01',
          endDate: '2027-07-07',
          priceMinor: 0,
        },
        {
          label: 'T2',
          startDate: '2027-08-01',
          endDate: '2027-08-07',
          priceMinor: 0,
        },
      ],
    });
    await prisma.freeEventUsage.createMany({
      data: [
        { organizationId: organization.id, eventId: event.id },
        { organizationId: organization.id, eventId: null },
      ],
    });
    const [first, second] = created.terms;
    const people: ParticipationStatus[][] = [
      ['confirmed', 'confirmed'],
      ['confirmed', 'cancelled'],
      ['pending', 'waitlisted'],
      ['cancelled', 'cancelled'],
    ];
    for (const [inFirst, inSecond] of people) {
      await createRegistration(prisma, {
        event: created.event,
        terms: [
          { term: first, status: inFirst },
          { term: second, status: inSecond },
        ],
      });
    }

    expect((await get(`${orgPath}/plan`, ownerId)).body.usage).toEqual({
      events: 2,
    });
    expect(
      (await get(`${orgPath}/events/${created.event.id}/plan`, ownerId)).body
        .usage,
    ).toEqual({ events: 2, confirmedParticipants: 2 });
    expect((await get(`${eventPath}/plan`, ownerId)).body.usage).toEqual({
      events: 2,
      confirmedParticipants: 0,
    });
  });

  it('gates a Premium feature by the stored period', async () => {
    const { organization, scope } = await setUp();
    await expect(
      entitlements.requireFeature(scope, 'meal_reports'),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'premium_required', feature: 'meal_reports' },
    });
    await subscribe(organization.id, 'monthly', fromNow(-1), fromNow(29));
    await expect(
      entitlements.requireFeature(scope, 'meal_reports'),
    ).resolves.toBeUndefined();
  });
});

describe('stored periods', () => {
  it('lets a renewal start where the previous period ends', async () => {
    const { organization } = await setUp();
    const boundary = new Date('2027-02-15T10:00:00Z');
    await subscribe(
      organization.id,
      'monthly',
      new Date('2027-01-15T10:00:00Z'),
      boundary,
    );
    await expect(
      subscribe(
        organization.id,
        'yearly',
        boundary,
        new Date('2028-02-15T10:00:00Z'),
      ),
    ).resolves.toBeDefined();
  });

  it('refuses an overlapping or empty period and keeps nothing of a refused write', async () => {
    const { organization, scope } = await setUp();
    const startsAt = new Date('2027-01-15T10:00:00Z');
    const endsAt = new Date('2027-02-15T10:00:00Z');
    await subscribe(organization.id, 'monthly', startsAt, endsAt);

    await expect(
      subscribe(
        organization.id,
        'yearly',
        new Date('2027-02-01T00:00:00Z'),
        new Date('2028-02-01T00:00:00Z'),
      ),
    ).rejects.toThrow();
    await expect(
      subscribe(organization.id, 'monthly', endsAt, endsAt),
    ).rejects.toThrow();

    // A write of two periods, the second invalid: neither is stored.
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.organizationSubscription.create({
          data: {
            organizationId: organization.id,
            plan: 'monthly',
            startsAt: new Date('2027-03-01T00:00:00Z'),
            endsAt: new Date('2027-04-01T00:00:00Z'),
          },
        });
        await tx.organizationSubscription.create({
          data: {
            organizationId: organization.id,
            plan: 'monthly',
            startsAt: new Date('2027-05-01T00:00:00Z'),
            endsAt: new Date('2027-04-01T00:00:00Z'),
          },
        });
      }),
    ).rejects.toThrow();
    expect(
      await prisma.organizationSubscription.count({
        where: { organizationId: organization.id },
      }),
    ).toBe(1);
    expect(
      (await entitlements.ofEvent(scope, new Date('2027-03-15T00:00:00Z')))
        .tier,
    ).toBe('free');
  });

  it('allows the same period in two organizations', async () => {
    const first = await setUp();
    const second = await setUp();
    const startsAt = fromNow(-1);
    const endsAt = fromNow(29);
    await subscribe(first.organization.id, 'monthly', startsAt, endsAt);
    await expect(
      subscribe(second.organization.id, 'monthly', startsAt, endsAt),
    ).resolves.toBeDefined();
  });
});
