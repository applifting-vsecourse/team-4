import { EventScope } from '@/modules/events/repositories/events.repository';
import { ChangeApprovalsRepository } from '@/modules/registrations/repositories/change-approvals.repository';
import {
  DecisionOutcome,
  RegistrationChangeModel,
} from '@/modules/registrations/repositories/registration-change-records';
import {
  conflict,
  notAvailable,
  refuse,
} from '@/modules/registrations/services/change-refusals';
import { ParticipantUpdateService } from '@/modules/registrations/services/participant-update.service';
import { Injectable } from '@nestjs/common';

/** The organizer's decisions on the participant's requests (F35-2a). */
@Injectable()
export class ChangeApprovalsService {
  constructor(
    private readonly repository: ChangeApprovalsRepository,
    private readonly updates: ParticipantUpdateService,
  ) {}

  async listPending(scope: EventScope): Promise<RegistrationChangeModel[]> {
    const changes = await this.repository.findPending(scope);
    if (!changes) throw notAvailable();
    return changes;
  }

  async approve(
    scope: EventScope,
    registrationId: string,
    changeId: string,
  ): Promise<RegistrationChangeModel> {
    const outcome = await this.repository.approve(
      scope,
      registrationId,
      changeId,
      new Date(),
    );
    return this.decided(outcome, registrationId);
  }

  async reject(
    scope: EventScope,
    registrationId: string,
    changeId: string,
  ): Promise<RegistrationChangeModel> {
    const outcome = await this.repository.reject(
      scope,
      registrationId,
      changeId,
      new Date(),
    );
    return this.decided(outcome, registrationId);
  }

  private decided(
    outcome: DecisionOutcome,
    registrationId: string,
  ): RegistrationChangeModel {
    if (outcome.kind === 'decided' || outcome.kind === 'already_decided') {
      this.updates.dispatch(registrationId);
      return outcome.change;
    }
    if (outcome.kind === 'not_found') throw notAvailable();
    if (outcome.kind === 'invalid') {
      throw conflict(
        'change_invalid',
        'Žádost už nejde provést, protože se přihláška nebo akce změnila.',
      );
    }
    throw refuse(outcome);
  }
}
