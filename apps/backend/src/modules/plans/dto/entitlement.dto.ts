import { SubscriptionPlan } from '@/generated/prisma/client';
import { Entitlement } from '@/modules/plans/domain/entitlement';
import {
  PREMIUM_FEATURES,
  PremiumFeature,
} from '@/modules/plans/domain/plan-catalog';
import { ApiProperty } from '@nestjs/swagger';

const PLANS: SubscriptionPlan[] = ['monthly', 'yearly'];

export class SubscriptionPeriodDto {
  @ApiProperty({ enum: PLANS })
  plan!: SubscriptionPlan;

  @ApiProperty({ format: 'date-time' })
  startsAt!: string;

  @ApiProperty({ format: 'date-time', description: 'Exclusive.' })
  endsAt!: string;
}

export class FreeLimitsDto {
  @ApiProperty({ description: 'Events created over the organization’s life.' })
  events!: number;

  @ApiProperty({ description: 'Distinct confirmed participants per event.' })
  confirmedParticipantsPerEvent!: number;
}

export class FreeUsageDto {
  @ApiProperty({
    description:
      'Events created in Free over the organization’s life, deleted ones too.',
  })
  events!: number;

  @ApiProperty({
    required: false,
    description: 'Distinct people with a confirmed term; on an event only.',
  })
  confirmedParticipants?: number;
}

export class EntitlementDto {
  @ApiProperty({ enum: ['free', 'premium'] })
  tier!: 'free' | 'premium';

  @ApiProperty({
    type: SubscriptionPeriodDto,
    nullable: true,
    description: 'The period in force now; null in Free.',
  })
  subscription!: SubscriptionPeriodDto | null;

  @ApiProperty({ enum: PREMIUM_FEATURES, isArray: true })
  features!: PremiumFeature[];

  @ApiProperty({
    type: FreeLimitsDto,
    nullable: true,
    description: 'Null with Premium, which has no such limits.',
  })
  limits!: FreeLimitsDto | null;

  @ApiProperty({
    type: FreeUsageDto,
    description: 'What counts toward the Free limits, in either plan.',
  })
  usage!: FreeUsageDto;

  static from(entitlement: Entitlement, usage: FreeUsageDto): EntitlementDto {
    return {
      tier: entitlement.tier,
      subscription:
        entitlement.tier === 'premium'
          ? {
              plan: entitlement.subscription.plan,
              startsAt: entitlement.subscription.startsAt.toISOString(),
              endsAt: entitlement.subscription.endsAt.toISOString(),
            }
          : null,
      features: [...entitlement.features],
      limits: entitlement.limits && { ...entitlement.limits },
      usage,
    };
  }
}
