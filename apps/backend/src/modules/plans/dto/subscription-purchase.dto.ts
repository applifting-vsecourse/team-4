import {
  SubscriptionPlan,
  SubscriptionPurchaseStatus,
} from '@/generated/prisma/client';
import { PurchaseKind } from '@/modules/plans/domain/subscription-purchase';
import {
  PurchaseOption,
  PurchaseOptions,
  PurchaseView,
} from '@/modules/plans/services/subscription-purchases.service';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

const PLANS: SubscriptionPlan[] = ['monthly', 'yearly'];
const KINDS: PurchaseKind[] = ['activation', 'renewal'];
const STATUSES: SubscriptionPurchaseStatus[] = [
  'pending',
  'succeeded',
  'failed',
];
const OUTCOMES = ['succeeded', 'failed'] as const;

export class PurchaseOptionDto {
  @ApiProperty({ enum: PLANS })
  plan!: SubscriptionPlan;

  @ApiProperty({ description: 'The final price in haléře, paid in advance.' })
  amountMinor!: number;

  @ApiProperty({
    enum: KINDS,
    description:
      'An activation starts at the successful payment; a renewal continues ' +
      'where the paid time ends.',
  })
  kind!: PurchaseKind;

  @ApiProperty({
    format: 'date-time',
    description: 'For an activation, the start if paid now.',
  })
  startsAt!: string;

  @ApiProperty({ format: 'date-time', description: 'Exclusive.' })
  endsAt!: string;

  static from(option: PurchaseOption): PurchaseOptionDto {
    return {
      plan: option.plan,
      amountMinor: option.amountMinor,
      kind: option.kind,
      startsAt: option.startsAt.toISOString(),
      endsAt: option.endsAt.toISOString(),
    };
  }
}

export class PurchaseOptionsDto {
  @ApiProperty({
    format: 'date-time',
    nullable: true,
    description:
      'Where the paid time runs to without a gap, renewals included; null in Free.',
  })
  paidUntil!: string | null;

  @ApiProperty({
    type: PurchaseOptionDto,
    isArray: true,
    description:
      'Both plans without a running subscription; otherwise only the ' +
      'renewal of the last period’s plan.',
  })
  options!: PurchaseOptionDto[];

  static from(options: PurchaseOptions): PurchaseOptionsDto {
    return {
      paidUntil: options.paidUntil?.toISOString() ?? null,
      options: options.options.map((option) => PurchaseOptionDto.from(option)),
    };
  }
}

export class PurchasePeriodDto {
  @ApiProperty({ enum: KINDS })
  kind!: PurchaseKind;

  @ApiProperty({ format: 'date-time' })
  startsAt!: string;

  @ApiProperty({ format: 'date-time', description: 'Exclusive.' })
  endsAt!: string;
}

export class SubscriptionPurchaseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organizationId!: string;

  @ApiProperty({ enum: PLANS })
  plan!: SubscriptionPlan;

  @ApiProperty({ description: 'In haléře.' })
  amountMinor!: number;

  @ApiProperty({ enum: STATUSES })
  status!: SubscriptionPurchaseStatus;

  @ApiProperty({
    type: PurchasePeriodDto,
    nullable: true,
    description:
      'The stored period once succeeded; while pending, the one a payment ' +
      'now would add. Null when failed or no longer payable.',
  })
  period!: PurchasePeriodDto | null;

  @ApiProperty({ format: 'date-time', nullable: true })
  completedAt!: string | null;

  static from(purchase: PurchaseView): SubscriptionPurchaseDto {
    return {
      id: purchase.id,
      organizationId: purchase.organizationId,
      plan: purchase.plan,
      amountMinor: purchase.amountMinor,
      status: purchase.status,
      period: purchase.period && {
        kind: purchase.period.kind,
        startsAt: purchase.period.startsAt.toISOString(),
        endsAt: purchase.period.endsAt.toISOString(),
      },
      completedAt: purchase.completedAt?.toISOString() ?? null,
    };
  }
}

export class StartPurchaseDto {
  @ApiProperty({ enum: PLANS })
  @IsIn(PLANS, { message: 'Vyberte měsíční nebo roční předplatné.' })
  plan!: SubscriptionPlan;

  @ApiProperty({
    format: 'uuid',
    description:
      'Generated when the summary opens and sent with every retry. The same ' +
      'key and plan return the same purchase (200); another plan or ' +
      'organization gives 409 `submission_key_reused`.',
  })
  @IsUUID('all', { message: 'Neplatný identifikátor odeslání.' })
  submissionKey!: string;
}

export class PurchasePaymentDto {
  @ApiProperty({
    enum: OUTCOMES,
    description: 'The result the test payment simulates.',
  })
  @IsIn(OUTCOMES, { message: 'Neplatný výsledek testovací platby.' })
  outcome!: (typeof OUTCOMES)[number];
}
