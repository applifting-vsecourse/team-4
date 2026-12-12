import {
  decideRetry,
  LEASE_MS,
  MAX_ATTEMPTS,
  SendFailure,
} from '@/core/email/delivery-policy';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Injectable } from '@nestjs/common';

/** What the restart-safe sender processes; magic links carry a one-time token. */
const RETRIED_TYPES = ['registration_confirmation', 'participant_update'];

/** A magic-link send that never settled: its token is gone, so it cannot be redone. */
const MAGIC_LINK_GRACE_MS = 10 * 60_000;

/**
 * The state machine of `email_delivery` shared by every sender:
 * pending → sending (leased) → accepted | failed, or back to pending with a
 * later `nextAttemptAt`. Every transition names the attempt it belongs to, so
 * a sender that lost its lease cannot overwrite the one that took over.
 */
@Injectable()
export class EmailDeliveriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Deliveries of a type due now, oldest first; one registration's or all.
   * Updates that an older unfinished update of the registration holds back are
   * left out before the limit applies, so waiting retries cannot fill a batch.
   * `claim` checks the same rule again, atomically.
   */
  async findDueIds(
    now: Date,
    options: {
      type: 'registration_confirmation' | 'participant_update';
      registrationId?: string;
      limit: number;
    },
  ): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT d."id"
      FROM "email_delivery" d
      WHERE d."type"::text = ${options.type}
        AND (${options.registrationId ?? null}::uuid IS NULL
          OR d."registrationId" = ${options.registrationId ?? null}::uuid)
        AND (
          (d."status" = 'pending'
            AND (d."nextAttemptAt" IS NULL OR d."nextAttemptAt" <= ${now}))
          OR (d."status" = 'sending'
            AND d."attempts" < ${MAX_ATTEMPTS}
            AND (d."leaseExpiresAt" IS NULL OR d."leaseExpiresAt" < ${now}))
        )
        AND NOT (
          d."type" = 'participant_update'
          AND EXISTS (
            SELECT 1 FROM "email_delivery" o
            WHERE o."registrationId" = d."registrationId"
              AND o."type" = 'participant_update'
              AND o."status" IN ('pending', 'sending')
              AND (o."createdAt", o."id") < (d."createdAt", d."id")))
      ORDER BY d."createdAt", d."id"
      LIMIT ${options.limit}`;
    return rows.map((row) => row.id);
  }

  /**
   * Takes a due delivery (or an abandoned one) for sending, in one statement:
   * of concurrent callers, in this process or another, exactly one wins.
   * Returns the number of this attempt, or null when someone else has it.
   */
  async claim(id: string, now: Date): Promise<number | null> {
    const rows = await this.prisma.$queryRaw<{ attempts: number }[]>`
      UPDATE "email_delivery"
      SET "status" = 'sending',
          "attempts" = "attempts" + 1,
          "leaseExpiresAt" = ${new Date(now.getTime() + LEASE_MS)},
          "updatedAt" = ${now}
      WHERE "id" = ${id}::uuid
        AND "type"::text = ANY(${RETRIED_TYPES})
        AND (
          ("status" = 'pending'
            AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= ${now}))
          OR ("status" = 'sending'
            AND "attempts" < ${MAX_ATTEMPTS}
            AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt" < ${now}))
        )
        -- An update never overtakes an older one of the registration that is
        -- still waiting for a retry, so stale news is not sent after newer.
        AND NOT (
          "type" = 'participant_update'
          AND EXISTS (
            SELECT 1 FROM "email_delivery" o
            WHERE o."registrationId" = "email_delivery"."registrationId"
              AND o."type" = 'participant_update'
              AND o."status" IN ('pending', 'sending')
              AND (o."createdAt", o."id") < ("email_delivery"."createdAt", "email_delivery"."id")))
      RETURNING "attempts"`;
    return rows[0]?.attempts ?? null;
  }

  /** Keeps the lease of an attempt that is still working; false once it is lost. */
  async extendLease(id: string, attempt: number, now: Date): Promise<boolean> {
    const done = await this.prisma.emailDelivery.updateMany({
      where: { id, status: 'sending', attempts: attempt },
      data: { leaseExpiresAt: new Date(now.getTime() + LEASE_MS) },
    });
    return done.count > 0;
  }

  async accept(
    id: string,
    attempt: number,
    providerMessageId: string | null,
  ): Promise<boolean> {
    const done = await this.prisma.emailDelivery.updateMany({
      where: { id, status: 'sending', attempts: attempt },
      data: {
        status: 'accepted',
        providerMessageId,
        errorMessage: null,
        errorCode: null,
        leaseExpiresAt: null,
        nextAttemptAt: null,
      },
    });
    return done.count > 0;
  }

  /** Retries later or ends as failed, as the failure and the attempt allow. */
  async fail(
    id: string,
    attempt: number,
    failure: SendFailure,
    message: string,
    now: Date,
  ): Promise<boolean> {
    const decision = decideRetry(failure, attempt, now);
    const done = await this.prisma.emailDelivery.updateMany({
      where: { id, status: 'sending', attempts: attempt },
      data: {
        status: decision.status,
        nextAttemptAt:
          decision.status === 'pending' ? decision.nextAttemptAt : null,
        errorMessage: message.slice(0, 1000),
        errorCode: failure.code,
        leaseExpiresAt: null,
      },
    });
    return done.count > 0;
  }

  /**
   * Ends what can no longer be sent: leases that ran out on the last allowed
   * attempt, and magic-link sends that never settled. Returns how many.
   */
  async failAbandoned(now: Date): Promise<number> {
    const data = {
      status: 'failed' as const,
      errorCode: 'abandoned',
      errorMessage: 'The send never finished',
      leaseExpiresAt: null,
    };
    const exhausted = await this.prisma.emailDelivery.updateMany({
      where: {
        type: { in: ['registration_confirmation', 'participant_update'] },
        status: 'sending',
        attempts: { gte: MAX_ATTEMPTS },
        OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: now } }],
      },
      data,
    });
    const magicLinks = await this.prisma.emailDelivery.updateMany({
      where: {
        type: 'participant_magic_link',
        status: { in: ['pending', 'sending'] },
        createdAt: { lt: new Date(now.getTime() - MAGIC_LINK_GRACE_MS) },
      },
      data,
    });
    return exhausted.count + magicLinks.count;
  }
}
