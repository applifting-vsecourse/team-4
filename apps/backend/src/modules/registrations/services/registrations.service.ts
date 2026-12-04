import { RateLimiter } from '@/core/rate-limit/rate-limiter.service';
import {
  ANSWER_MESSAGES,
  AnswerError,
} from '@/modules/registrations/domain/questions';
import {
  RegistrationInput,
  RegistrationResultModel,
  submissionHash,
} from '@/modules/registrations/domain/registration';
import { RegistrationsRepository } from '@/modules/registrations/repositories/registrations.repository';
import { RegistrationConfirmationService } from '@/modules/registrations/services/registration-confirmation.service';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '@/modules/rooms/repositories/rooms.repository';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

// Error bodies carry a `code` (and the form `field` where one fits) next to
// the Czech `message`, so the form can put the error at the right input.
const eventUnavailable = (): NotFoundException =>
  new NotFoundException({
    statusCode: 404,
    code: 'event_unavailable',
    message: 'Přihlašování na tuto akci není dostupné.',
  });

// Reveals nothing of the existing registration (S2-08): no state, no terms.
const alreadyRegistered = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'already_registered',
    field: 'email',
    message: 'Přihláška s tímto e-mailem na tuto akci již existuje.',
  });

const keyReused = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'submission_key_reused',
    message:
      'Tato přihláška už byla odeslána s jinými údaji. Načtěte formulář znovu.',
  });

/** Answers that don't fit the questions: changed ones are a conflict, the rest invalid. */
export const answersRefused = (
  error: AnswerError,
): ConflictException | BadRequestException => {
  const body = {
    code: error,
    field: 'answers',
    message: ANSWER_MESSAGES[error],
  };
  return error === 'questions_changed'
    ? new ConflictException({ statusCode: 409, ...body })
    : new BadRequestException({ statusCode: 400, ...body });
};

export type SubmitResult = {
  /** False when this repeats a submission that was already saved. */
  created: boolean;
  result: RegistrationResultModel;
};

@Injectable()
export class RegistrationsService {
  constructor(
    private readonly repository: RegistrationsRepository,
    private readonly confirmation: RegistrationConfirmationService,
    private readonly limiter: RateLimiter,
  ) {}

  /**
   * A repeat of a saved submission (same key and content) returns the stored
   * result unchanged, whatever the event or capacity is now. Anything else is
   * decided against the current state of the event.
   */
  async submit(
    publicId: string,
    input: RegistrationInput,
    clientIp = 'unknown',
  ): Promise<SubmitResult> {
    const payloadHash = submissionHash(input);
    const stored = await this.storedResult(publicId, input, payloadHash);
    if (stored) return { created: false, result: stored };
    // Before anything is written or sent (#559); a repeat above is not limited.
    await this.limiter.registration(clientIp, publicId);

    let outcome;
    try {
      outcome = await this.repository.submit(publicId, input, payloadHash);
    } catch (error) {
      if (isForeignKeyViolation(error))
        throw answersRefused('questions_changed');
      if (!isUniqueViolation(error)) throw error;
      // Either a concurrent submit with the same key won the race, or the
      // e-mail is already registered for this event.
      const raced = await this.storedResult(publicId, input, payloadHash);
      if (raced) return { created: false, result: raced };
      throw alreadyRegistered();
    }

    if (outcome.kind === 'event_unavailable') throw eventUnavailable();
    if (outcome.kind === 'conditions_unconfirmed') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'conditions_unconfirmed',
        field: 'conditionsConfirmed',
        message: 'Potvrďte, že jste si přečetli podmínky účasti.',
      });
    }
    if (outcome.kind === 'answers_invalid') throw answersRefused(outcome.error);
    if (outcome.kind === 'term_unknown') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'term_unknown',
        field: 'termIds',
        message: 'Vyberte termíny této akce.',
      });
    }
    // Only after the commit: a rolled-back submit never sends anything.
    this.confirmation.dispatch(outcome.result.id);
    return { created: true, result: outcome.result };
  }

  private async storedResult(
    publicId: string,
    input: RegistrationInput,
    payloadHash: string,
  ): Promise<RegistrationResultModel | null> {
    const stored = await this.repository.findBySubmissionKey(
      input.submissionKey,
    );
    if (!stored) return null;
    if (stored.publicId !== publicId || stored.payloadHash !== payloadHash) {
      throw keyReused();
    }
    return stored.result;
  }
}
