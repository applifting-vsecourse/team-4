import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  allows,
  Entitlement,
  entitlementAt,
} from '@/modules/plans/domain/entitlement';
import { PremiumFeature } from '@/modules/plans/domain/plan-catalog';
import { SubscriptionsRepository } from '@/modules/plans/repositories/subscriptions.repository';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const unavailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');

/**
 * The one place that decides what an organization and its events may use.
 * Only stored periods grant Premium, never a plan or price from the client.
 * A failed read throws instead of falling back to Free or Premium.
 */
@Injectable()
export class EntitlementsService {
  constructor(private readonly repository: SubscriptionsRepository) {}

  async ofOrganization(
    organizationId: string,
    ownerId: string,
    at = new Date(),
  ): Promise<Entitlement> {
    const periods = await this.repository.coveringOrganization(
      organizationId,
      ownerId,
      at,
    );
    if (!periods) throw unavailable();
    return entitlementAt(periods, at);
  }

  /** An event follows its organization's subscription. */
  async ofEvent(scope: EventScope, at = new Date()): Promise<Entitlement> {
    const periods = await this.repository.coveringEvent(scope, at);
    if (!periods) throw unavailable();
    return entitlementAt(periods, at);
  }

  /** For Premium operations: 403 `premium_required` without a current subscription. */
  async requireFeature(
    scope: EventScope,
    feature: PremiumFeature,
    at = new Date(),
  ): Promise<void> {
    if (allows(await this.ofEvent(scope, at), feature)) return;
    throw new ForbiddenException({
      statusCode: 403,
      code: 'premium_required',
      message: 'Tato funkce vyžaduje Premium.',
      feature,
    });
  }
}
