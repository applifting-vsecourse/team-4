import { ChangePlan } from '@/modules/registrations/domain/registration-change';
import {
  DecisionOutcome,
  PreviewOutcome,
  SubmitOutcome,
} from '@/modules/registrations/repositories/registration-change-records';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

// How a registration change that did not succeed answers the API, for every
// flow (participant, organizer, approval).

export const conflict = (
  code: string,
  message: string,
  extra: object = {},
): ConflictException =>
  new ConflictException({ statusCode: 409, code, message, ...extra });

export const unavailable = (): NotFoundException =>
  new NotFoundException({
    statusCode: 404,
    code: 'registration_unavailable',
    message: 'Přihláška není dostupná.',
  });

export const PENDING = conflict(
  'change_pending',
  'Přihláška má nevyřízenou žádost o změnu.',
);

/** The organizer's change waits until the participant's request is decided. */
export const ORGANIZER_PENDING = conflict(
  'change_pending',
  'Přihláška má nevyřízenou žádost účastníka o změnu. Nejdřív o ní rozhodněte.',
);

export type Failure = Exclude<
  SubmitOutcome | DecisionOutcome | PreviewOutcome,
  {
    kind:
      | 'applied'
      | 'requested'
      | 'roommates_applied'
      | 'decided'
      | 'already_decided'
      | 'preview';
  }
>;

/** The fresh review that comes with a refusal, in the shape of the preview endpoint. */
const previewOf = (plan: ChangePlan, version = 0): object => ({
  version,
  requiresApproval: plan.requiresApproval,
  kinds: plan.kinds,
  moves: plan.moves.map(
    ({ fromTermId, toTermId, resultStatus, requiresReleaseConsent }) => ({
      fromTermId,
      toTermId,
      resultStatus,
      requiresReleaseConsent,
    }),
  ),
  summary: plan.summary,
});

/** The answer for everything that is not a success. */
export const refuse = (outcome: Failure, version?: number): Error => {
  switch (outcome.kind) {
    case 'not_found':
      return unavailable();
    case 'stale':
      return conflict(
        'registration_stale',
        'Přihláška se mezitím změnila. Načtěte ji znovu a změnu potvrďte.',
      );
    case 'roommate_stale':
      return conflict(
        'registration_stale',
        'Přihláška nebo přání na spolubydlící se mezitím změnilo. Načtěte ji znovu a změnu potvrďte.',
      );
    case 'change_pending':
      return PENDING;
    case 'conflict':
      return conflict(
        'change_already_decided',
        'O žádosti už bylo rozhodnuto jinak.',
      );
    case 'approval_changed':
      return conflict(
        'approval_changed',
        'Pravidla schvalování se mezitím změnila. Zkontrolujte změnu znovu.',
        { preview: previewOf(outcome.plan, version) },
      );
    case 'release_consent_required':
      return conflict(
        'release_consent_required',
        'Přesunem přijdete o potvrzené místo a nový termín čeká na rozhodnutí organizátora. Je potřeba váš souhlas.',
        { preview: previewOf(outcome.plan, version) },
      );
    case 'invalid':
      return new BadRequestException({
        statusCode: 400,
        code: outcome.error.code,
        message: outcome.error.message,
      });
    case 'roommate_invalid':
      return new BadRequestException({
        statusCode: 400,
        code: 'roommate_invalid',
        message: outcome.message,
      });
  }
};

export const notAvailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');
