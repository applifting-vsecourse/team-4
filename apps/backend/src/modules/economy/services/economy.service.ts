import {
  economySummary,
  EventEconomy,
  EventExpenseFields,
  EventExpenseModel,
} from '@/modules/economy/domain/economy';
import { EconomyRepository } from '@/modules/economy/repositories/economy.repository';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { isFutureDate } from '@/modules/registrations/domain/payment';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const notAvailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');

const futureDate = (): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    code: 'paid_on_future',
    field: 'paidOn',
    message: 'Datum zaplacení nesmí být v budoucnosti.',
  });

/** Správa akce → Ekonomika: income against the expenses already paid (S6-01). */
@Injectable()
export class EconomyService {
  constructor(private readonly economy: EconomyRepository) {}

  /** A foreign event looks the same as a missing one (S2-03). */
  async overview(scope: EventScope): Promise<EventEconomy> {
    const found = await this.economy.totals(scope);
    if (!found) throw notAvailable();
    return { summary: economySummary(found.totals), expenses: found.expenses };
  }

  async addExpense(
    scope: EventScope,
    fields: EventExpenseFields,
  ): Promise<EventExpenseModel> {
    if (isFutureDate(fields.paidOn)) throw futureDate();
    const created = await this.economy.create(scope, fields);
    if (!created) throw notAvailable();
    return created;
  }

  async changeExpense(
    scope: EventScope,
    expenseId: string,
    fields: EventExpenseFields,
  ): Promise<EventExpenseModel> {
    if (isFutureDate(fields.paidOn)) throw futureDate();
    const changed = await this.economy.update(scope, expenseId, fields);
    if (!changed) throw notAvailable();
    return changed;
  }

  async removeExpense(scope: EventScope, expenseId: string): Promise<void> {
    if (!(await this.economy.remove(scope, expenseId))) throw notAvailable();
  }
}
