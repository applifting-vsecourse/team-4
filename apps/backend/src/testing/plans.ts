import { FreeLimitsRepository } from '@/modules/plans/repositories/free-limits.repository';
import { SubscriptionsRepository } from '@/modules/plans/repositories/subscriptions.repository';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';

/**
 * What a testing module needs for `EntitlementsService`, without
 * `PlansModule` and the BetterAuth configuration it imports.
 */
export const ENTITLEMENT_PROVIDERS = [
  EntitlementsService,
  SubscriptionsRepository,
  FreeLimitsService,
  FreeLimitsRepository,
];
