import { EventScope } from '@/modules/events/repositories/events.repository';
import { ManagedRegistrationDetailModel } from '@/modules/registrations/domain/managed-registration';
import { isFutureDate } from '@/modules/registrations/domain/payment';
import {
  RefundFields,
  RefundInput,
} from '@/modules/registrations/domain/refund';
import { EventRegistrationsRepository } from '@/modules/registrations/repositories/event-registrations.repository';
import {
  RefundOutcome,
  RefundsRepository,
} from '@/modules/registrations/repositories/refunds.repository';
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
    code: 'refunded_on_future',
    field: 'refundedOn',
    message: 'Datum vrácení nesmí být v budoucnosti.',
  });

const exceeds = (refundableMinor: number): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'refund_exceeds_payments',
    refundableMinor,
    message:
      'Vratka nesmí být vyšší než dosud nevrácené evidované platby přihlášky.',
  });

const keyReused = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'submission_key_reused',
    message:
      'Tato vratka už byla odeslána s jinými údaji. Otevřete dialog znovu.',
  });

export type RefundResult = {
  /** False when this repeats a refund that was already saved. */
  created: boolean;
  registration: ManagedRegistrationDetailModel;
};

/** Manual evidence of refunds already made; the app moves no money (S6-01). */
@Injectable()
export class RefundsService {
  constructor(
    private readonly refunds: RefundsRepository,
    private readonly registrations: EventRegistrationsRepository,
  ) {}

  async record(
    scope: EventScope,
    registrationId: string,
    input: RefundInput,
  ): Promise<RefundResult> {
    if (isFutureDate(input.refundedOn)) throw futureDate();
    const outcome = await this.refunds.create(
      scope,
      registrationId,
      input,
      scope.ownerId,
    );
    return this.finish(scope, registrationId, outcome);
  }

  async correct(
    scope: EventScope,
    registrationId: string,
    refundId: string,
    fields: RefundFields,
  ): Promise<RefundResult> {
    if (isFutureDate(fields.refundedOn)) throw futureDate();
    const outcome = await this.refunds.update(
      scope,
      registrationId,
      refundId,
      fields,
    );
    return this.finish(scope, registrationId, outcome);
  }

  async remove(
    scope: EventScope,
    registrationId: string,
    refundId: string,
  ): Promise<ManagedRegistrationDetailModel> {
    if (!(await this.refunds.remove(scope, registrationId, refundId))) {
      throw notAvailable();
    }
    return this.read(scope, registrationId);
  }

  private async finish(
    scope: EventScope,
    registrationId: string,
    outcome: RefundOutcome,
  ): Promise<RefundResult> {
    if (outcome.kind === 'missing') throw notAvailable();
    if (outcome.kind === 'key_reused') throw keyReused();
    if (outcome.kind === 'exceeds') throw exceeds(outcome.refundableMinor);
    // Read back from the database, never an optimistic result.
    return {
      created: outcome.created,
      registration: await this.read(scope, registrationId),
    };
  }

  private async read(
    scope: EventScope,
    registrationId: string,
  ): Promise<ManagedRegistrationDetailModel> {
    const registration = await this.registrations.findOne(
      scope,
      registrationId,
    );
    if (!registration) throw notAvailable();
    return registration;
  }
}
