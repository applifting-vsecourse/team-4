import { ChangeProposal } from '@/modules/registrations/domain/registration-change';
import { ParticipantChangesRepository } from '@/modules/registrations/repositories/participant-changes.repository';
import {
  ChangePreview,
  RegistrationChangeModel,
} from '@/modules/registrations/repositories/registration-change-records';
import { RoommateWishesRepository } from '@/modules/registrations/repositories/roommate-wishes.repository';
import {
  refuse,
  unavailable,
} from '@/modules/registrations/services/change-refusals';
import { ParticipantUpdateService } from '@/modules/registrations/services/participant-update.service';
import { Injectable } from '@nestjs/common';

/** The participant's changes of an own registration (F35-2a). */
@Injectable()
export class ParticipantChangesService {
  constructor(
    private readonly repository: ParticipantChangesRepository,
    private readonly updates: ParticipantUpdateService,
    private readonly roommates: RoommateWishesRepository,
  ) {}

  async preview(
    accountId: string,
    registrationId: string,
    proposal: ChangeProposal,
  ): Promise<ChangePreview> {
    const outcome = await this.repository.preview(
      accountId,
      registrationId,
      proposal,
    );
    if (outcome.kind === 'preview') return outcome.preview;
    throw refuse(outcome);
  }

  async submit(
    accountId: string,
    registrationId: string,
    input: {
      proposal: ChangeProposal;
      expectedVersion: number;
      expectsApproval: boolean;
      roommateRegistrationIds?: readonly string[];
    },
  ): Promise<
    | {
        outcome: 'applied' | 'requested';
        change: RegistrationChangeModel;
      }
    | { outcome: 'roommates_applied' }
  > {
    const outcome = await this.repository.submit(
      accountId,
      registrationId,
      {
        ...input,
        saveRoommates:
          input.roommateRegistrationIds === undefined
            ? undefined
            : async (tx) => {
                const saved = await this.roommates.replaceInTransaction(
                  tx,
                  accountId,
                  registrationId,
                  input.roommateRegistrationIds!,
                );
                if (!saved) return null;
                return saved.result === 'saved'
                  ? { result: 'saved' as const }
                  : saved;
              },
      },
      new Date(),
    );
    if (outcome.kind === 'applied' || outcome.kind === 'requested') {
      this.updates.dispatch(registrationId);
      return { outcome: outcome.kind, change: outcome.change };
    }
    if (outcome.kind === 'roommates_applied')
      return { outcome: 'roommates_applied' };
    throw refuse(outcome, input.expectedVersion);
  }

  async listOwn(
    accountId: string,
    registrationId: string,
  ): Promise<RegistrationChangeModel[]> {
    const changes = await this.repository.findOwn(accountId, registrationId);
    if (!changes) throw unavailable();
    return changes;
  }
}
