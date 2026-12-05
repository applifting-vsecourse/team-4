import { randomUUID } from 'node:crypto';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { fromDate, toDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  isSameMovement,
  MovementIdentity,
} from '@/modules/payments/domain/bank-movement';
import { StatementTransaction } from '@/modules/payments/domain/bank-statement';
import { BankTransactionModel } from '@/modules/payments/domain/bank-transaction';
import {
  PairingCandidate,
  UnpairedTransaction,
} from '@/modules/payments/domain/pairing';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import { isUniqueViolation } from '@/modules/rooms/repositories/rooms.repository';
import { Injectable } from '@nestjs/common';

const ownEvent = (scope: EventScope): Prisma.EventWhereInput => ({
  id: scope.eventId,
  organizationId: scope.organizationId,
  organization: { ownerId: scope.ownerId },
});

type Client = Prisma.TransactionClient | PrismaService;

/**
 * The movements among these that a payment of the organization credits
 * already (#573), from any event's copy of them.
 */
const creditedAmong = async <T extends MovementIdentity>(
  client: Client,
  organizationId: string,
  movements: T[],
): Promise<Set<T>> => {
  if (!movements.length) return new Set();
  const credits = await client.bankMovementCredit.findMany({
    where: {
      organizationId,
      bankTransactionId: {
        in: [...new Set(movements.map((entry) => entry.bankTransactionId))],
      },
    },
    select: { sourceAccount: true, bankTransactionId: true },
  });
  return new Set(
    movements.filter((movement) =>
      credits.some((credit) => isSameMovement(credit, movement)),
    ),
  );
};

/**
 * The event's unpaired copies, without those whose movement another event's
 * payment credits.
 */
const notCreditedElsewhere = async <T extends MovementIdentity>(
  client: Client,
  organizationId: string,
  unpaired: T[],
): Promise<T[]> => {
  const credited = await creditedAmong(client, organizationId, unpaired);
  return unpaired.filter((entry) => !credited.has(entry));
};

@Injectable()
export class BankTransactionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async isOwnEvent(scope: EventScope): Promise<boolean> {
    const event = await this.prisma.event.findFirst({
      where: ownEvent(scope),
      select: { id: true },
    });
    return event !== null;
  }

  /**
   * The event's queue (F24): transactions not paired with any registration,
   * newest first; the scope is checked in the same query. A movement credited
   * in another event of the organization is not offered (#573).
   */
  async listUnpaired(scope: EventScope): Promise<BankTransactionModel[]> {
    const unpaired = await this.prisma.bankTransaction.findMany({
      where: { eventId: scope.eventId, event: ownEvent(scope), payment: null },
      orderBy: [{ bookedOn: 'desc' }, { bankTransactionId: 'desc' }],
    });
    const rows = await notCreditedElsewhere(
      this.prisma,
      scope.organizationId,
      unpaired,
    );
    return rows.map((row) => ({
      id: row.id,
      bankTransactionId: row.bankTransactionId,
      bookedOn: fromDate(row.bookedOn),
      amountMinor: row.amountMinor,
      variableSymbol: row.variableSymbol,
      counterpartyAccount: row.counterpartyAccount,
      counterpartyName: row.counterpartyName,
      message: row.message,
      importedAt: row.importedAt,
    }));
  }

  /**
   * Stores the movements of one statement new to the event and returns how
   * many there were. A movement already imported, also by a concurrent
   * import, is skipped by the unique index, never stored twice; so is one
   * stored before the account was read (#573).
   */
  async insertNew(
    scope: EventScope,
    sourceAccount: string,
    transactions: StatementTransaction[],
  ): Promise<number> {
    if (!transactions.length) return 0;
    const withoutAccount = await this.prisma.bankTransaction.findMany({
      where: {
        eventId: scope.eventId,
        sourceAccount: null,
        bankTransactionId: {
          in: transactions.map((entry) => entry.bankTransactionId),
        },
      },
      select: { bankTransactionId: true },
    });
    const isStored = new Set(
      withoutAccount.map((entry) => entry.bankTransactionId),
    );
    const fresh = transactions.filter(
      (entry) => !isStored.has(entry.bankTransactionId),
    );
    if (!fresh.length) return 0;
    const { count } = await this.prisma.bankTransaction.createMany({
      data: fresh.map((transaction) => ({
        organizationId: scope.organizationId,
        eventId: scope.eventId,
        importedById: scope.ownerId,
        sourceAccount,
        bankTransactionId: transaction.bankTransactionId,
        bookedOn: toDate(transaction.bookedOn),
        amountMinor: transaction.amountMinor,
        variableSymbol: transaction.variableSymbol,
        counterpartyAccount: transaction.counterpartyAccount,
        counterpartyName: transaction.counterpartyName,
        message: transaction.message,
      })),
      skipDuplicates: true,
    });
    return count;
  }

  /**
   * The movements of the statement that wait in the event unpaired because a
   * payment in another event of the organization credits them (#573).
   */
  async countCreditedElsewhere(
    scope: EventScope,
    sourceAccount: string,
    transactions: StatementTransaction[],
  ): Promise<number> {
    if (!transactions.length) return 0;
    const unpaired = await this.prisma.bankTransaction.findMany({
      where: {
        eventId: scope.eventId,
        event: ownEvent(scope),
        payment: null,
        OR: [{ sourceAccount }, { sourceAccount: null }],
        bankTransactionId: {
          in: transactions.map((entry) => entry.bankTransactionId),
        },
      },
      select: { sourceAccount: true, bankTransactionId: true },
    });
    const credited = await creditedAmong(
      this.prisma,
      scope.organizationId,
      unpaired,
    );
    return credited.size;
  }

  /**
   * The unpaired transactions of the event and its registrations, by symbol.
   * A movement credited in another event of the organization is left out.
   */
  async pairingInputs(scope: EventScope): Promise<{
    transactions: UnpairedTransaction[];
    candidates: PairingCandidate[];
  }> {
    const [unpaired, candidates] = await this.prisma.$transaction([
      this.prisma.bankTransaction.findMany({
        where: {
          eventId: scope.eventId,
          event: ownEvent(scope),
          payment: null,
        },
        orderBy: [{ bookedOn: 'asc' }, { bankTransactionId: 'asc' }],
        select: {
          id: true,
          variableSymbol: true,
          sourceAccount: true,
          bankTransactionId: true,
        },
      }),
      this.prisma.registration.findMany({
        where: {
          eventId: scope.eventId,
          organizationId: scope.organizationId,
          event: ownEvent(scope),
        },
        select: { id: true, variableSymbol: true },
      }),
    ]);
    const transactions = await notCreditedElsewhere(
      this.prisma,
      scope.organizationId,
      unpaired,
    );
    return {
      transactions: transactions.map(({ id, variableSymbol }) => ({
        id,
        variableSymbol,
      })),
      candidates,
    };
  }

  /**
   * Credits the transaction to a registration of its own event as a received
   * payment, and queues the participant's update about it in the same
   * database transaction: the stored event of a received payment (S4-06).
   * A transaction already paired, also by a concurrent request, is credited
   * at most once; the unique index decides. So is its movement in the whole
   * organization (#573): a lock on the organization and the bank's id lets
   * one pairing of the movement at a time check the credits, those of copies
   * without an account among them, and the unique index of the credits backs
   * the movements with one.
   */
  async pair(
    scope: EventScope,
    transactionId: string,
    registrationId: string,
    manual: { recordedById: string; reason: string } | null,
  ): Promise<PairingOutcome> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const transaction = await tx.bankTransaction.findFirst({
          where: {
            id: transactionId,
            eventId: scope.eventId,
            event: ownEvent(scope),
          },
          select: {
            amountMinor: true,
            bookedOn: true,
            sourceAccount: true,
            bankTransactionId: true,
            payment: { select: { id: true } },
          },
        });
        if (!transaction) return 'transaction_not_found';
        if (transaction.payment) return 'already_paired';
        await tx.$queryRaw`
          SELECT 1 AS "locked" FROM (
            SELECT pg_advisory_xact_lock(
              hashtext(${scope.organizationId}),
              hashtext(${transaction.bankTransactionId})
            )
          ) AS "movement"`;
        const credited = await creditedAmong(tx, scope.organizationId, [
          transaction,
        ]);
        if (credited.size) return 'credited_elsewhere';
        const registration = await tx.registration.findFirst({
          where: {
            id: registrationId,
            eventId: scope.eventId,
            organizationId: scope.organizationId,
          },
          select: { id: true },
        });
        if (!registration) return 'registration_unavailable';
        const payment = await tx.payment.create({
          data: {
            organizationId: scope.organizationId,
            registrationId,
            submissionKey: randomUUID(),
            amountMinor: transaction.amountMinor,
            receivedOn: transaction.bookedOn,
            source: 'bank_transfer',
            bankTransactionId: transactionId,
            recordedById: manual?.recordedById ?? null,
            assignmentReason: manual?.reason ?? null,
          },
          select: { id: true },
        });
        await tx.bankMovementCredit.create({
          data: {
            organizationId: scope.organizationId,
            sourceAccount: transaction.sourceAccount,
            bankTransactionId: transaction.bankTransactionId,
            paymentId: payment.id,
          },
        });
        await queueParticipantUpdate(tx, {
          registrationId,
          reason: 'paymentRecorded',
          dedupKey: `payment:${payment.id}`,
          paymentId: payment.id,
        });
        return 'paired';
      });
    } catch (error) {
      if (isUniqueViolation(error)) return 'already_paired';
      throw error;
    }
  }
}

export type PairingOutcome =
  | 'paired'
  | 'already_paired'
  /** Another event's copy of the movement is credited (#573). */
  | 'credited_elsewhere'
  | 'transaction_not_found'
  | 'registration_unavailable';
