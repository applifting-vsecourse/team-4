import { SubscriptionPlan } from '@/generated/prisma/client';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import { SUBSCRIPTION_PRICES_MINOR } from '@/modules/plans/domain/plan-catalog';
import {
  kindOfStored,
  NextPeriod,
  nextPeriod,
  paidUntil,
  PurchaseKind,
  scheduledChange,
} from '@/modules/plans/domain/subscription-purchase';
import {
  PaymentOutcome,
  StoredPurchase,
  SubscriptionPurchasesRepository,
} from '@/modules/plans/repositories/subscription-purchases.repository';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const PLANS: SubscriptionPlan[] = ['monthly', 'yearly'];

const unavailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');

const changeScheduled = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'plan_change_scheduled',
    message:
      'Do začátku naplánovaného tarifu nelze předplatné obnovit ani změnit. Načtěte nastavení tarifu znovu.',
  });

const keyReused = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'submission_key_reused',
    message:
      'Tento nákup už byl potvrzen s jiným tarifem. Načtěte stránku znovu.',
  });

/** A plan the organization can buy now, with the period it would add. */
export type PurchaseOption = {
  plan: SubscriptionPlan;
  amountMinor: number;
  kind: PurchaseKind;
  startsAt: Date;
  endsAt: Date;
};

export type PurchaseOptions = {
  /** Where the paid time runs to without a gap; null in Free. */
  paidUntil: Date | null;
  /** The other plan that follows the paid time, until it starts. */
  scheduledChange: SubscriptionPeriod | null;
  options: PurchaseOption[];
};

/** A purchase with the period it added or, while pending, would add now. */
export type PurchaseView = StoredPurchase & {
  /** Null when failed, or when a pending one could no longer be paid. */
  period: { kind: PurchaseKind; startsAt: Date; endsAt: Date } | null;
};

/**
 * Activation, manual renewal and change of interval of the organization's
 * subscription (#651, #655, ADR-0015) with a simulated payment: nothing is
 * charged. Only a succeeded
 * payment adds a period; choosing a plan or opening the summary adds nothing.
 */
@Injectable()
export class SubscriptionPurchasesService {
  constructor(private readonly repository: SubscriptionPurchasesRepository) {}

  async options(
    organizationId: string,
    ownerId: string,
    at = new Date(),
  ): Promise<PurchaseOptions> {
    const periods = await this.repository.periodsEndingAfter(
      organizationId,
      ownerId,
      at,
    );
    if (!periods) throw unavailable();
    return {
      paidUntil: paidUntil(periods, at),
      scheduledChange: scheduledChange(periods, at),
      options: PLANS.map((plan) => nextPeriod(periods, plan, at)).flatMap(
        (next) => (next.kind === 'change_scheduled' ? [] : [toOption(next)]),
      ),
    };
  }

  /**
   * Confirms the summary: a pending purchase to pay. The same key and plan
   * return the same purchase (`created: false`), so a double click or a retry
   * never starts a second one.
   */
  async start(
    organizationId: string,
    ownerId: string,
    input: { plan: SubscriptionPlan; submissionKey: string },
    at = new Date(),
  ): Promise<{ created: boolean; purchase: PurchaseView }> {
    const stored = await this.repeated(organizationId, ownerId, input);
    if (stored) return { created: false, purchase: stored };

    const periods = await this.repository.periodsEndingAfter(
      organizationId,
      ownerId,
      at,
    );
    if (!periods) throw unavailable();
    const next = nextPeriod(periods, input.plan, at);
    if (next.kind === 'change_scheduled') throw changeScheduled();

    const created = await this.repository.create({
      organizationId,
      createdById: ownerId,
      submissionKey: input.submissionKey,
      plan: input.plan,
      amountMinor: SUBSCRIPTION_PRICES_MINOR[input.plan],
    });
    if (created) return { created: true, purchase: withPeriod(created, next) };
    // The same key was confirmed meanwhile.
    const raced = await this.repeated(organizationId, ownerId, input);
    if (!raced) throw keyReused();
    return { created: false, purchase: raced };
  }

  async get(
    organizationId: string,
    ownerId: string,
    purchaseId: string,
    at = new Date(),
  ): Promise<PurchaseView> {
    const purchase = await this.repository.find(
      organizationId,
      ownerId,
      purchaseId,
    );
    if (!purchase) throw unavailable();
    return this.view(purchase, ownerId, at);
  }

  /**
   * The simulated payment. A pending purchase is completed once; a completed
   * one returns its result unchanged whatever outcome is sent, so a lost
   * response is answered by sending it again.
   */
  async pay(
    organizationId: string,
    ownerId: string,
    purchaseId: string,
    outcome: PaymentOutcome,
    at = new Date(),
  ): Promise<PurchaseView> {
    const result = await this.repository.complete(
      organizationId,
      ownerId,
      purchaseId,
      outcome,
      at,
      (periods, plan) => nextPeriod(periods, plan, at),
    );
    if (result.kind === 'not_found') throw unavailable();
    if (result.kind === 'change_scheduled') throw changeScheduled();
    return this.view(result.purchase, ownerId, at);
  }

  private async repeated(
    organizationId: string,
    ownerId: string,
    input: { plan: SubscriptionPlan; submissionKey: string },
  ): Promise<PurchaseView | null> {
    const stored = await this.repository.findBySubmissionKey(
      input.submissionKey,
    );
    if (!stored) return null;
    if (stored.organizationId !== organizationId || stored.plan !== input.plan)
      throw keyReused();
    return this.get(organizationId, ownerId, stored.id);
  }

  private async view(
    purchase: StoredPurchase,
    ownerId: string,
    at: Date,
  ): Promise<PurchaseView> {
    if (purchase.status === 'failed') return { ...purchase, period: null };
    if (purchase.subscription && purchase.completedAt) {
      const { startsAt, endsAt } = purchase.subscription;
      const followsPaidTime =
        startsAt.getTime() > purchase.completedAt.getTime();
      const kind = kindOfStored(
        purchase.subscription,
        purchase.completedAt,
        followsPaidTime
          ? await this.repository.planEndingAt(
              purchase.organizationId,
              startsAt,
            )
          : null,
      );
      return { ...purchase, period: { kind, startsAt, endsAt } };
    }
    const periods = await this.repository.periodsEndingAfter(
      purchase.organizationId,
      ownerId,
      at,
    );
    if (!periods) throw unavailable();
    return withPeriod(purchase, nextPeriod(periods, purchase.plan, at));
  }
}

const toOption = (
  next: Exclude<NextPeriod, { kind: 'change_scheduled' }>,
): PurchaseOption => ({
  plan: next.plan,
  amountMinor: SUBSCRIPTION_PRICES_MINOR[next.plan],
  kind: next.kind,
  startsAt: next.startsAt,
  endsAt: next.endsAt,
});

const withPeriod = (
  purchase: StoredPurchase,
  next: NextPeriod,
): PurchaseView => ({
  ...purchase,
  period:
    next.kind === 'change_scheduled'
      ? null
      : { kind: next.kind, startsAt: next.startsAt, endsAt: next.endsAt },
});
