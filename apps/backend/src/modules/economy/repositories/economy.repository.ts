import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  EconomyTotals,
  EventExpenseFields,
  EventExpenseInput,
  EventExpenseModel,
  outstandingMinor,
} from '@/modules/economy/domain/economy';
import { fromDate, toDate } from '@/modules/events/domain/calendar-date';
import { netPaidMinor } from '@/modules/registrations/domain/managed-registration';
import {
  EventScope,
  organizerEvent,
  organizerOrganization,
} from '@/shared/auth/organizer-scope';
import { Injectable } from '@nestjs/common';

const expenseSelect = {
  id: true,
  name: true,
  amountMinor: true,
  paidOn: true,
  note: true,
} as const;

const toExpense = (row: {
  id: string;
  name: string;
  amountMinor: number;
  paidOn: Date;
  note: string | null;
}): EventExpenseModel => ({ ...row, paidOn: fromDate(row.paidOn) });

export type ExpenseCreation =
  | { kind: 'saved'; created: boolean; expense: EventExpenseModel }
  | { kind: 'key_reused' }
  | { kind: 'missing' };

/** Every lookup carries the organization and its owner (data-model.md §3.2). */
@Injectable()
export class EconomyRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The sums of one event in a single snapshot; null for a foreign or missing event. */
  async totals(
    scope: EventScope,
  ): Promise<{ totals: EconomyTotals; expenses: EventExpenseModel[] } | null> {
    return this.prisma.$transaction(
      async (tx) => {
        if (!(await this.inScope(tx, scope))) return null;
        const [terms, payments, refunds, sum, expenses, registrations] =
          await Promise.all([
            tx.registrationTerm.aggregate({
              where: { eventId: scope.eventId, status: 'confirmed' },
              _sum: { priceMinor: true },
            }),
            tx.payment.aggregate({
              where: { registration: { eventId: scope.eventId } },
              _sum: { amountMinor: true },
            }),
            tx.refund.aggregate({
              where: { registration: { eventId: scope.eventId } },
              _sum: { amountMinor: true },
            }),
            tx.eventExpense.aggregate({
              where: { eventId: scope.eventId },
              _sum: { amountMinor: true },
            }),
            tx.eventExpense.findMany({
              where: { eventId: scope.eventId },
              orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
              select: expenseSelect,
            }),
            tx.registration.findMany({
              where: { eventId: scope.eventId },
              select: {
                terms: {
                  where: { status: 'confirmed' },
                  select: { priceMinor: true },
                },
                payments: { select: { amountMinor: true } },
                refunds: { select: { amountMinor: true } },
              },
            }),
          ]);
        return {
          totals: {
            expectedIncomeMinor: terms._sum.priceMinor ?? 0,
            receivedMinor: payments._sum.amountMinor ?? 0,
            refundedMinor: refunds._sum.amountMinor ?? 0,
            expensesMinor: sum._sum.amountMinor ?? 0,
            outstandingMinor: outstandingMinor(
              registrations.map((registration) => ({
                dueMinor: registration.terms.reduce(
                  (due, term) => due + term.priceMinor,
                  0,
                ),
                paidMinor: netPaidMinor(
                  registration.payments,
                  registration.refunds,
                ),
              })),
            ),
          },
          expenses: expenses.map(toExpense),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  /** A repeat of one submission returns the saved expense and adds nothing. */
  async create(
    scope: EventScope,
    input: EventExpenseInput,
  ): Promise<ExpenseCreation> {
    if (!(await this.inScope(this.prisma, scope))) return { kind: 'missing' };
    const { eventId } = scope;
    const { submissionKey, name, amountMinor, note } = input;
    // The unique key decides between concurrent repeats.
    const { count } = await this.prisma.eventExpense.createMany({
      data: {
        organizationId: scope.organizationId,
        eventId,
        submissionKey,
        name,
        amountMinor,
        paidOn: toDate(input.paidOn),
        note,
        createdById: scope.ownerId,
      },
      skipDuplicates: true,
    });
    const expense = toExpense(
      await this.prisma.eventExpense.findUniqueOrThrow({
        where: { eventId_submissionKey: { eventId, submissionKey } },
        select: expenseSelect,
      }),
    );
    const isSame =
      expense.name === name &&
      expense.amountMinor === amountMinor &&
      expense.paidOn === input.paidOn &&
      expense.note === note;
    return isSame
      ? { kind: 'saved', created: count === 1, expense }
      : { kind: 'key_reused' };
  }

  async update(
    scope: EventScope,
    expenseId: string,
    fields: EventExpenseFields,
  ): Promise<EventExpenseModel | null> {
    // One transaction: the row cannot be deleted between the write and the read.
    const row = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.eventExpense.updateMany({
        where: this.expenseWhere(scope, expenseId),
        data: {
          name: fields.name,
          amountMinor: fields.amountMinor,
          paidOn: toDate(fields.paidOn),
          note: fields.note,
        },
      });
      return count === 0
        ? null
        : tx.eventExpense.findUniqueOrThrow({
            where: { id: expenseId },
            select: expenseSelect,
          });
    });
    return row ? toExpense(row) : null;
  }

  async remove(scope: EventScope, expenseId: string): Promise<boolean> {
    const { count } = await this.prisma.eventExpense.deleteMany({
      where: this.expenseWhere(scope, expenseId),
    });
    return count > 0;
  }

  private expenseWhere(
    scope: EventScope,
    expenseId: string,
  ): Prisma.EventExpenseWhereInput {
    return {
      id: expenseId,
      eventId: scope.eventId,
      organizationId: scope.organizationId,
      organization: organizerOrganization(scope.ownerId),
    };
  }

  private async inScope(
    db: Pick<PrismaService, 'event'>,
    scope: EventScope,
  ): Promise<boolean> {
    const event = await db.event.findFirst({
      where: organizerEvent(scope),
      select: { id: true },
    });
    return event !== null;
  }
}
