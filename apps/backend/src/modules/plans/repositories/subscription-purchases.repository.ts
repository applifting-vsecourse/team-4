import { PrismaService } from '@/core/prisma/prisma.service';
import {
  SubscriptionPlan,
  SubscriptionPurchaseStatus,
} from '@/generated/prisma/client';
import { scheduleMissedProposals } from '@/modules/accommodation/repositories/term-inputs';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import { NextPeriod } from '@/modules/plans/domain/subscription-purchase';
import { isUniqueViolation } from '@/modules/rooms/repositories/rooms.repository';
import { organizerOrganization } from '@/shared/auth/organizer-scope';
import { Injectable } from '@nestjs/common';

const PERIOD = { plan: true, startsAt: true, endsAt: true } as const;

const PURCHASE = {
  id: true,
  organizationId: true,
  submissionKey: true,
  plan: true,
  amountMinor: true,
  status: true,
  createdAt: true,
  completedAt: true,
  subscription: { select: PERIOD },
} as const;

export type StoredPurchase = {
  id: string;
  organizationId: string;
  submissionKey: string;
  plan: SubscriptionPlan;
  amountMinor: number;
  status: SubscriptionPurchaseStatus;
  createdAt: Date;
  completedAt: Date | null;
  /** The period the payment added; set exactly when it succeeded. */
  subscription: SubscriptionPeriod | null;
};

export type PaymentOutcome = 'succeeded' | 'failed';

export type CompletedPurchase =
  | { kind: 'not_found' }
  /** A change of plan is scheduled; nothing was stored. */
  | { kind: 'change_scheduled' }
  | { kind: 'completed'; purchase: StoredPurchase };

/**
 * Purchases of the organization's subscription and the periods they add
 * (ADR-0015). Reads are scoped to the organization's owner; `null` is a
 * missing or foreign organization or purchase.
 */
@Injectable()
export class SubscriptionPurchasesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The organization's periods that end after `from`, oldest first. */
  async periodsEndingAfter(
    organizationId: string,
    ownerId: string,
    from: Date,
  ): Promise<SubscriptionPeriod[] | null> {
    const row = await this.prisma.organization.findFirst({
      where: { id: organizationId, ...organizerOrganization(ownerId) },
      select: {
        subscriptions: {
          where: { endsAt: { gt: from } },
          orderBy: { startsAt: 'asc' },
          select: PERIOD,
        },
      },
    });
    return row?.subscriptions ?? null;
  }

  /** The plan of the organization's period that ends exactly at `at`. */
  async planEndingAt(
    organizationId: string,
    at: Date,
  ): Promise<SubscriptionPlan | null> {
    const period = await this.prisma.organizationSubscription.findFirst({
      where: { organizationId, endsAt: at },
      select: { plan: true },
    });
    return period?.plan ?? null;
  }

  async find(
    organizationId: string,
    ownerId: string,
    purchaseId: string,
  ): Promise<StoredPurchase | null> {
    return this.prisma.subscriptionPurchase.findFirst({
      where: {
        id: purchaseId,
        organizationId,
        organization: organizerOrganization(ownerId),
      },
      select: PURCHASE,
    });
  }

  /** The purchase confirmed under this key, in any organization. */
  async findBySubmissionKey(
    submissionKey: string,
  ): Promise<StoredPurchase | null> {
    return this.prisma.subscriptionPurchase.findUnique({
      where: { submissionKey },
      select: PURCHASE,
    });
  }

  /** A pending purchase; `null` when the key is already used meanwhile. */
  async create(input: {
    organizationId: string;
    createdById: string;
    submissionKey: string;
    plan: SubscriptionPlan;
    amountMinor: number;
  }): Promise<StoredPurchase | null> {
    try {
      return await this.prisma.subscriptionPurchase.create({
        data: input,
        select: PURCHASE,
      });
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  }

  /**
   * Completes a pending purchase once. The organization row is locked, so two
   * payments of one organization never read the same last period: the second
   * continues from the first. A completed purchase comes back unchanged.
   */
  async complete(
    organizationId: string,
    ownerId: string,
    purchaseId: string,
    outcome: PaymentOutcome,
    at: Date,
    decide: (
      periods: SubscriptionPeriod[],
      plan: SubscriptionPlan,
    ) => NextPeriod,
  ): Promise<CompletedPurchase> {
    return this.prisma.$transaction(async (tx) => {
      const inScope = await tx.subscriptionPurchase.findFirst({
        where: {
          id: purchaseId,
          organizationId,
          organization: organizerOrganization(ownerId),
        },
        select: { id: true },
      });
      if (!inScope) return { kind: 'not_found' };
      await tx.$queryRaw`
        SELECT o."id" FROM "organization" o
        WHERE o."id" = ${organizationId}::uuid
        FOR NO KEY UPDATE`;
      const current = await tx.subscriptionPurchase.findUniqueOrThrow({
        where: { id: purchaseId },
        select: PURCHASE,
      });
      if (current.status !== 'pending') {
        return { kind: 'completed', purchase: current };
      }

      if (outcome === 'failed') {
        const purchase = await tx.subscriptionPurchase.update({
          where: { id: purchaseId },
          data: { status: 'failed', completedAt: at },
          select: PURCHASE,
        });
        return { kind: 'completed', purchase };
      }

      const periods = await tx.organizationSubscription.findMany({
        where: { organizationId, endsAt: { gt: at } },
        orderBy: { startsAt: 'asc' },
        select: PERIOD,
      });
      const next = decide(periods, current.plan);
      if (next.kind === 'change_scheduled') return { kind: 'change_scheduled' };
      const period = await tx.organizationSubscription.create({
        data: {
          organizationId,
          plan: next.plan,
          startsAt: next.startsAt,
          endsAt: next.endsAt,
        },
        select: { id: true },
      });
      // A renewal or a change continues Premium, so nothing was missed.
      if (next.kind === 'activation') {
        await scheduleMissedProposals(tx, organizationId);
      }
      const purchase = await tx.subscriptionPurchase.update({
        where: { id: purchaseId },
        data: {
          status: 'succeeded',
          subscriptionId: period.id,
          completedAt: at,
        },
        select: PURCHASE,
      });
      return { kind: 'completed', purchase };
    });
  }
}
