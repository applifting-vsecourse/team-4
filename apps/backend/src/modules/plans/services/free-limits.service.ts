import { Prisma } from '@/generated/prisma/client';
import { entitlementAt } from '@/modules/plans/domain/entitlement';
import {
  eventLimitRefusal,
  FreeLimitRefusal,
  participantLimitRefusal,
} from '@/modules/plans/domain/free-limits';
import {
  FreeLimitsRepository,
  FreeUsage,
} from '@/modules/plans/repositories/free-limits.repository';
import { ForbiddenException, Injectable } from '@nestjs/common';

type Db = Prisma.TransactionClient;

/**
 * Enforces the Free limits inside the transaction of the write they guard
 * (ADR-0016): the plan, the count and the write are one consistent step, so a
 * concurrent write or a plan that ends meanwhile cannot slip past them.
 */
@Injectable()
export class FreeLimitsService {
  constructor(private readonly repository: FreeLimitsRepository) {}

  /**
   * Locks the organization's event creation and says whether one more event
   * may be created now; `record` then counts the created event when in Free.
   */
  async beforeEventCreation(
    tx: Db,
    organizationId: string,
    at = new Date(),
  ): Promise<
    | { refusal: FreeLimitRefusal }
    | { refusal: null; record: (eventId: string) => Promise<void> }
  > {
    await this.repository.lockEventCreation(tx, organizationId);
    const entitlement = entitlementAt(
      await this.repository.coveringPeriods(tx, organizationId, at),
      at,
    );
    const used = entitlement.limits
      ? await this.repository.eventsUsed(tx, organizationId)
      : 0;
    const refusal = eventLimitRefusal(entitlement, used);
    if (refusal) return { refusal };
    return {
      refusal: null,
      record: async (eventId) => {
        if (entitlement.limits) {
          await this.repository.recordEvent(tx, organizationId, eventId);
        }
      },
    };
  }

  /** Serializes confirmations in the event; see the repository for the lock order. */
  lockConfirmations(tx: Db, eventId: string): Promise<void> {
    return this.repository.lockConfirmations(tx, eventId);
  }

  /** Whether confirming these registrations would exceed Free; call under `lockConfirmations`. */
  async confirmationRefusal(
    tx: Db,
    organizationId: string,
    eventId: string,
    registrationIds: readonly string[],
    at = new Date(),
  ): Promise<FreeLimitRefusal | null> {
    const entitlement = entitlementAt(
      await this.repository.coveringPeriods(tx, organizationId, at),
      at,
    );
    if (!entitlement.limits) return null;
    const [used, adding] = await Promise.all([
      this.repository.confirmedPeople(tx, eventId),
      this.repository.notYetConfirmed(tx, eventId, registrationIds),
    ]);
    return participantLimitRefusal(entitlement, used, adding);
  }

  /** What Free has used: events of the organization and, with an event, its confirmed people. */
  async usage(
    db: Db,
    organizationId: string,
    eventId?: string,
  ): Promise<FreeUsage> {
    const events = await this.repository.eventsUsed(db, organizationId);
    if (!eventId) return { events };
    return {
      events,
      confirmedParticipants: await this.repository.confirmedPeople(db, eventId),
    };
  }
}

/** 403 with the limit, what is used and what Free allows; nothing was saved. */
export function freeLimitReached(
  refusal: FreeLimitRefusal,
): ForbiddenException {
  if (refusal.limit === 'events') {
    return new ForbiddenException({
      statusCode: 403,
      code: 'free_event_limit',
      message:
        `Ve Free lze vytvořit nejvýše ${refusal.allowed} akce za celou dobu ` +
        'existence organizace a všechny už jsou využité. Smazání akce místo ' +
        'nevrací. Další akci vytvoříte s Premium.',
      ...refusal,
    });
  }
  return new ForbiddenException({
    statusCode: 403,
    code: 'free_participant_limit',
    message:
      `Ve Free lze v akci potvrdit nejvýše ${refusal.allowed} účastníků ` +
      `a potvrzených je ${refusal.used}. Nikdo nebyl potvrzen; ` +
      'další potvrzení vyžaduje Premium.',
    ...refusal,
  });
}
