import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  EconomyTotals,
  EventExpenseFields,
  EventExpenseModel,
} from '@/modules/economy/domain/economy';
import { fromDate, toDate } from '@/modules/events/domain/calendar-date';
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
        const [terms, payments, refunds, sum, expenses] = await Promise.all([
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
        ]);
        return {
          totals: {
            expectedIncomeMinor: terms._sum.priceMinor ?? 0,
            receivedMinor: payments._sum.amountMinor ?? 0,
            refundedMinor: refunds._sum.amountMinor ?? 0,
            expensesMinor: sum._sum.amountMinor ?? 0,
          },
          expenses: expenses.map(toExpense),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async create(
    scope: EventScope,
    fields: EventExpenseFields,
  ): Promise<EventExpenseModel | null> {
    if (!(await this.inScope(this.prisma, scope))) return null;
    const row = await this.prisma.eventExpense.create({
      data: {
        organizationId: scope.organizationId,
        eventId: scope.eventId,
        name: fields.name,
        amountMinor: fields.amountMinor,
        paidOn: toDate(fields.paidOn),
        note: fields.note,
        createdById: scope.ownerId,
      },
      select: expenseSelect,
    });
    return toExpense(row);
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
