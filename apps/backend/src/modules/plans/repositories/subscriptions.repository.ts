import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import { Injectable } from '@nestjs/common';

const PERIOD = { plan: true, startsAt: true, endsAt: true } as const;

/** Periods covering `at`; the exclusion constraint leaves at most one. */
const covering = (
  at: Date,
): {
  where: Prisma.OrganizationSubscriptionWhereInput;
  select: typeof PERIOD;
} => ({
  where: { startsAt: { lte: at }, endsAt: { gt: at } },
  select: PERIOD,
});

/**
 * Reads the stored subscription periods within the owner's scope. `null` is an
 * organization or event that does not exist or belongs to someone else. There
 * is no write here: activation and renewal own those.
 */
@Injectable()
export class SubscriptionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async coveringOrganization(
    organizationId: string,
    ownerId: string,
    at: Date,
  ): Promise<SubscriptionPeriod[] | null> {
    const row = await this.prisma.organization.findFirst({
      where: { id: organizationId, ownerId },
      select: { subscriptions: covering(at) },
    });
    return row?.subscriptions ?? null;
  }

  async coveringEvent(
    scope: EventScope,
    at: Date,
  ): Promise<SubscriptionPeriod[] | null> {
    const row = await this.prisma.event.findFirst({
      where: {
        id: scope.eventId,
        organizationId: scope.organizationId,
        organization: { ownerId: scope.ownerId },
      },
      select: { organization: { select: { subscriptions: covering(at) } } },
    });
    return row?.organization.subscriptions ?? null;
  }
}
