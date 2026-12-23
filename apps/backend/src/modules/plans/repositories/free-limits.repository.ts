import { Prisma } from '@/generated/prisma/client';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import { Injectable } from '@nestjs/common';

type Db = Prisma.TransactionClient;

/** What counts toward the Free limits; `confirmedParticipants` for an event only. */
export type FreeUsage = { events: number; confirmedParticipants?: number };

const CONFIRMED = { terms: { some: { status: 'confirmed' as const } } };

/**
 * What the Free limits are counted from (ADR-0016). Every method runs in the
 * caller's transaction, so a check and the write it guards see one state.
 */
@Injectable()
export class FreeLimitsRepository {
  /** The periods covering `at`, read in the transaction that relies on them. */
  async coveringPeriods(
    db: Db,
    organizationId: string,
    at: Date,
  ): Promise<SubscriptionPeriod[]> {
    return db.organizationSubscription.findMany({
      where: { organizationId, startsAt: { lte: at }, endsAt: { gt: at } },
      select: { plan: true, startsAt: true, endsAt: true },
    });
  }

  /**
   * Serializes the creates of one organization's events: the second of two
   * concurrent creates counts after the first has recorded its event.
   */
  async lockEventCreation(db: Db, organizationId: string): Promise<void> {
    await db.$queryRaw`
      SELECT "id" FROM "organization"
      WHERE "id" = ${organizationId}::uuid FOR NO KEY UPDATE`;
  }

  /** Events created in Free over the organization's life, deleted ones too. */
  async eventsUsed(db: Db, organizationId: string): Promise<number> {
    return db.freeEventUsage.count({ where: { organizationId } });
  }

  async recordEvent(
    db: Db,
    organizationId: string,
    eventId: string,
  ): Promise<void> {
    await db.freeEventUsage.create({ data: { organizationId, eventId } });
  }

  /**
   * Serializes the confirmations of one event across its terms. Taken after
   * the registration locks and before the term lock (data-model.md §3.6).
   */
  async lockConfirmations(db: Db, eventId: string): Promise<void> {
    await db.$queryRaw`
      SELECT 1 AS "locked" FROM (
        SELECT pg_advisory_xact_lock(
          hashtext('free_participants'), hashtext(${eventId})
        )
      ) AS "confirmations"`;
  }

  /** Distinct people with at least one confirmed term in the event. */
  async confirmedPeople(db: Db, eventId: string): Promise<number> {
    return db.registration.count({ where: { eventId, ...CONFIRMED } });
  }

  /** How many of these registrations have no confirmed term in the event yet. */
  async notYetConfirmed(
    db: Db,
    eventId: string,
    registrationIds: readonly string[],
  ): Promise<number> {
    const ids = [...new Set(registrationIds)];
    if (ids.length === 0) return 0;
    const confirmed = await db.registration.count({
      where: { id: { in: ids }, eventId, ...CONFIRMED },
    });
    return ids.length - confirmed;
  }
}
