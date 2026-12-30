import {
  economySummary,
  EventEconomy,
  EventExpenseFields,
  EventExpenseInput,
  EventExpenseModel,
} from '@/modules/economy/domain/economy';
import { EconomyRepository } from '@/modules/economy/repositories/economy.repository';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
import { isFutureDate } from '@/modules/registrations/domain/payment';
import { EventScope } from '@/shared/auth/organizer-scope';
import {
  BadRequestException,
  ConflictException,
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

const keyReused = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'submission_key_reused',
    message:
      'Tento výdaj už byl odeslán s jinými údaji. Otevřete dialog znovu.',
  });

/** Správa akce → Ekonomika: income against the expenses already paid. Premium. */
@Injectable()
export class EconomyService {
  constructor(
    private readonly economy: EconomyRepository,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** A foreign event looks the same as a missing one. */
  async overview(scope: EventScope): Promise<EventEconomy> {
    await this.requirePremium(scope);
    const found = await this.economy.totals(scope);
    if (!found) throw notAvailable();
    return { summary: economySummary(found.totals), expenses: found.expenses };
  }

  async addExpense(
    scope: EventScope,
    input: EventExpenseInput,
  ): Promise<{ created: boolean; expense: EventExpenseModel }> {
    await this.requirePremium(scope);
    if (isFutureDate(input.paidOn)) throw futureDate();
    const outcome = await this.economy.create(scope, input);
    if (outcome.kind === 'missing') throw notAvailable();
    if (outcome.kind === 'key_reused') throw keyReused();
    return { created: outcome.created, expense: outcome.expense };
  }

  async changeExpense(
    scope: EventScope,
    expenseId: string,
    fields: EventExpenseFields,
  ): Promise<EventExpenseModel> {
    await this.requirePremium(scope);
    if (isFutureDate(fields.paidOn)) throw futureDate();
    const changed = await this.economy.update(scope, expenseId, fields);
    if (!changed) throw notAvailable();
    return changed;
  }

  async removeExpense(scope: EventScope, expenseId: string): Promise<void> {
    await this.requirePremium(scope);
    if (!(await this.economy.remove(scope, expenseId))) throw notAvailable();
  }

  /** 403 `premium_required` in Free; a foreign event stays a 404. */
  private requirePremium(scope: EventScope): Promise<void> {
    return this.entitlements.requireFeature(scope, 'economics');
  }
}
