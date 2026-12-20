import { EventScope } from '@/modules/events/repositories/events.repository';
import { ChangeProposal } from '@/modules/registrations/domain/registration-change';
import { OrganizerChangesRepository } from '@/modules/registrations/repositories/organizer-changes.repository';
import {
  ChangeForm,
  ChangePreview,
  RegistrationChangeModel,
} from '@/modules/registrations/repositories/registration-change-records';
import { RoommateWishesRepository } from '@/modules/registrations/repositories/roommate-wishes.repository';
import {
  notAvailable,
  ORGANIZER_PENDING,
  refuse,
} from '@/modules/registrations/services/change-refusals';
import { ParticipantUpdateService } from '@/modules/registrations/services/participant-update.service';
import { Injectable } from '@nestjs/common';

/** The organizer's own changes of a registration of the event (F10-1). */
@Injectable()
export class OrganizerChangesService {
  constructor(
    private readonly repository: OrganizerChangesRepository,
    private readonly updates: ParticipantUpdateService,
    private readonly roommates: RoommateWishesRepository,
  ) {}

  async changeForm(
    scope: EventScope,
    registrationId: string,
  ): Promise<ChangeForm> {
    const form = await this.repository.findChangeForm(scope, registrationId);
    if (!form) throw notAvailable();
    return form;
  }

  async previewManaged(
    scope: EventScope,
    registrationId: string,
    proposal: ChangeProposal,
  ): Promise<ChangePreview> {
    const outcome = await this.repository.previewManaged(
      scope,
      registrationId,
      proposal,
    );
    if (outcome.kind === 'preview') return outcome.preview;
    if (outcome.kind === 'not_found') throw notAvailable();
    if (outcome.kind === 'change_pending') throw ORGANIZER_PENDING;
    throw refuse(outcome);
  }

  /** The organizer's own change (F10-1), made at once and mailed to the participant. */

  async submitManaged(
    scope: EventScope,
    registrationId: string,
    input: {
      proposal: ChangeProposal;
      expectedVersion: number;
      roommateRegistrationIds?: readonly string[];
      expectedRoommateRegistrationIds?: readonly string[];
    },
    authorId: string,
  ): Promise<RegistrationChangeModel> {
    const outcome = await this.repository.submitManaged(
      scope,
      registrationId,
      {
        ...input,
        saveRoommates:
          input.roommateRegistrationIds === undefined
            ? undefined
            : (tx, ids, expectedIds) =>
                this.roommates.replaceForOrganizerInTransaction(
                  tx,
                  scope,
                  registrationId,
                  ids,
                  input.expectedRoommateRegistrationIds ?? expectedIds,
                ),
      },
      authorId,
      new Date(),
    );
    if (outcome.kind === 'applied') {
      this.updates.dispatch(registrationId);
      return outcome.change;
    }
    if (outcome.kind === 'not_found') throw notAvailable();
    if (outcome.kind === 'change_pending') throw ORGANIZER_PENDING;
    if (outcome.kind === 'roommate_stale')
      throw refuse({ kind: 'roommate_stale' }, input.expectedVersion);
    throw refuse(outcome, input.expectedVersion);
  }

  async listManaged(
    scope: EventScope,
    registrationId: string,
  ): Promise<RegistrationChangeModel[]> {
    const changes = await this.repository.findManaged(scope, registrationId);
    if (!changes) throw notAvailable();
    return changes;
  }
}
