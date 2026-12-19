import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { toDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  isSameRefund,
  refundableMinor,
  RefundFields,
  RefundInput,
} from '@/modules/registrations/domain/refund';
import { Injectable } from '@nestjs/common';

export type RefundOutcome =
  | { kind: 'saved'; created: boolean }
  | { kind: 'key_reused' }
  | { kind: 'missing' }
  /** The refund would exceed what the payments still hold. */
  | { kind: 'exceeds'; refundableMinor: number };

type Tx = Prisma.TransactionClient;

@Injectable()
export class RefundsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Whether the registration belongs to the event of an organization of the caller (§3.2). */
  async registrationInScope(
    scope: EventScope,
    registrationId: string,
  ): Promise<boolean> {
    const found = await this.prisma.registration.findFirst({
      where: {
        id: registrationId,
        eventId: scope.eventId,
        organizationId: scope.organizationId,
        event: { organization: { ownerId: scope.ownerId } },
      },
      select: { id: true },
    });
    return found !== null;
  }

  /**
   * Saves a refund under a row lock on the registration, so concurrent
   * refunds are checked one after another against what is left to return.
   */
  async create(
    scope: EventScope,
    registrationId: string,
    input: RefundInput,
    recordedById: string,
  ): Promise<RefundOutcome> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lock(tx, scope, registrationId))) {
        return { kind: 'missing' };
      }
      const saved = await tx.refund.findUnique({
        where: { submissionKey: input.submissionKey },
        select: {
          registrationId: true,
          amountMinor: true,
          refundedOn: true,
          note: true,
        },
      });
      if (saved) {
        return isSameRefund(saved, registrationId, input)
          ? { kind: 'saved', created: false }
          : { kind: 'key_reused' };
      }
      const left = await this.refundable(tx, registrationId, null);
      if (input.amountMinor > left) {
        return { kind: 'exceeds', refundableMinor: left };
      }
      await tx.refund.create({
        data: {
          organizationId: scope.organizationId,
          registrationId,
          submissionKey: input.submissionKey,
          amountMinor: input.amountMinor,
          refundedOn: toDate(input.refundedOn),
          note: input.note,
          recordedById,
        },
      });
      return { kind: 'saved', created: true };
    });
  }

  /** Corrects a refund of the registration; the new amount is checked like a new one. */
  async update(
    scope: EventScope,
    registrationId: string,
    refundId: string,
    fields: RefundFields,
  ): Promise<RefundOutcome> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lock(tx, scope, registrationId))) {
        return { kind: 'missing' };
      }
      const existing = await tx.refund.findFirst({
        where: { id: refundId, registrationId },
        select: { id: true },
      });
      if (!existing) return { kind: 'missing' };
      const left = await this.refundable(tx, registrationId, refundId);
      if (fields.amountMinor > left) {
        return { kind: 'exceeds', refundableMinor: left };
      }
      await tx.refund.update({
        where: { id: refundId },
        data: {
          amountMinor: fields.amountMinor,
          refundedOn: toDate(fields.refundedOn),
          note: fields.note,
        },
      });
      return { kind: 'saved', created: false };
    });
  }

  /** Removes a refund of the registration; false when it is not there. */
  async remove(
    scope: EventScope,
    registrationId: string,
    refundId: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lock(tx, scope, registrationId))) return false;
      const { count } = await tx.refund.deleteMany({
        where: { id: refundId, registrationId },
      });
      return count > 0;
    });
  }

  /** Locks the registration of the caller's event; false when it is not there. */
  private async lock(
    tx: Tx,
    scope: EventScope,
    registrationId: string,
  ): Promise<boolean> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT r."id" FROM "registration" r
      JOIN "organization" o ON o."id" = r."organizationId"
      WHERE r."id" = ${registrationId}::uuid
        AND r."eventId" = ${scope.eventId}::uuid
        AND r."organizationId" = ${scope.organizationId}::uuid
        AND o."ownerId" = ${scope.ownerId}
      FOR UPDATE OF r`;
    return rows.length > 0;
  }

  private async refundable(
    tx: Tx,
    registrationId: string,
    excludingRefundId: string | null,
  ): Promise<number> {
    const [payments, refunds] = await Promise.all([
      tx.payment.findMany({
        where: { registrationId },
        select: { amountMinor: true },
      }),
      tx.refund.findMany({
        where: {
          registrationId,
          ...(excludingRefundId ? { id: { not: excludingRefundId } } : {}),
        },
        select: { amountMinor: true },
      }),
    ]);
    return refundableMinor(payments, refunds);
  }
}
