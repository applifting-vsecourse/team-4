import { PrismaService } from '@/core/prisma/prisma.service';
import { SubscriptionsRepository } from '@/modules/plans/repositories/subscriptions.repository';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

const scope = { organizationId: 'org', ownerId: 'owner', eventId: 'event' };
const now = new Date('2027-01-20T00:00:00Z');
const current = {
  plan: 'monthly' as const,
  startsAt: new Date('2027-01-15T00:00:00Z'),
  endsAt: new Date('2027-02-15T00:00:00Z'),
};

const serviceWith = (
  repository: Partial<SubscriptionsRepository>,
): EntitlementsService =>
  new EntitlementsService(
    repository as SubscriptionsRepository,
    {} as FreeLimitsService,
    {} as PrismaService,
  );

describe('EntitlementsService', () => {
  it('reads a missing or foreign event as unavailable, not as Free', async () => {
    const service = serviceWith({
      coveringEvent: () => Promise.resolve(null),
      coveringOrganization: () => Promise.resolve(null),
    });
    await expect(service.ofEvent(scope, now)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.ofOrganization('org', 'owner', now),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('passes a failed read on instead of granting Free or Premium', async () => {
    const failure = new Error('connection lost');
    const service = serviceWith({
      coveringEvent: () => Promise.reject(failure),
    });
    await expect(service.ofEvent(scope, now)).rejects.toBe(failure);
    await expect(service.requireFeature(scope, 'economics', now)).rejects.toBe(
      failure,
    );
  });

  it('refuses a Premium feature in Free with premium_required', async () => {
    const service = serviceWith({ coveringEvent: () => Promise.resolve([]) });
    const refusal = service.requireFeature(scope, 'room_proposals', now);
    await expect(refusal).rejects.toBeInstanceOf(ForbiddenException);
    await expect(refusal).rejects.toMatchObject({
      response: { code: 'premium_required', feature: 'room_proposals' },
    });
  });

  it('allows a Premium feature with a current period', async () => {
    const service = serviceWith({
      coveringEvent: () => Promise.resolve([current]),
    });
    await expect(
      service.requireFeature(scope, 'room_proposals', now),
    ).resolves.toBeUndefined();
  });
});
