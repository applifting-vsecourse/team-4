import {
  Gender,
  GENDER_OTHER_MAX_LENGTH,
  GENDERS,
} from '@/modules/registrations/domain/gender';
import {
  MAX_QUESTIONS,
  missingRequired,
  questionsVersion,
} from '@/modules/registrations/domain/questions';
import { ParticipationStatus } from '@/modules/registrations/domain/registration';
import {
  CHANGEABLE_FIELDS,
  ChangeableField,
  ChangeKind,
  ChangeNeeds,
  changeNeedsOf,
  ChangePlan,
  ChangeSummary,
  HealthChange,
  Money,
  NeedsChange,
  PlannedMove,
  PlannedTerm,
  RoommateWishChange,
} from '@/modules/registrations/domain/registration-change';
import { AvailableTermDto } from '@/modules/registrations/dto/participant-registration.dto';
import {
  GENDER_MESSAGE,
  GenderOther,
  IsInternationalPhone,
  toE164,
  trim,
} from '@/modules/registrations/dto/registration-input.dto';
import { RegistrationNeedsDto } from '@/modules/registrations/dto/registration-needs.dto';
import {
  AnswerInputDto,
  FormQuestionDto,
} from '@/modules/registrations/dto/registration-questions.dto';
import {
  ChangeForm,
  ChangePreview,
  RegistrationChangeModel,
} from '@/modules/registrations/repositories/registration-changes.repository';
import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const KINDS: ChangeKind[] = [
  'data',
  'move',
  'add_terms',
  'cancel_terms',
  'cancel_all',
  'roommates',
];
const FIELDS: readonly ChangeableField[] = CHANGEABLE_FIELDS;
const STATES: ParticipationStatus[] = [
  'pending',
  'confirmed',
  'waitlisted',
  'cancelled',
];
const STATUSES = ['pending', 'applied', 'approved', 'rejected'] as const;

// ─── Input ──────────────────────────────────────────────────────────────────

export class TermMoveDto {
  @ApiProperty({
    format: 'uuid',
    description: 'An active term of the registration.',
  })
  @IsUUID('all', { message: 'Neplatný termín.' })
  fromTermId!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'A term of the same event that is not active in the registration.',
  })
  @IsUUID('all', { message: 'Neplatný termín.' })
  toTermId!: string;

  @ApiProperty({
    description:
      'Consent to give up the confirmed place of `fromTermId`; the new term ' +
      "waits for the organizer's decision. Required when moving from a " +
      'confirmed term, else 409 `release_consent_required`.',
  })
  @IsBoolean()
  acceptRelease!: boolean;
}

/** What a participant changes; a field left out stays as it is. */
export class ChangeAnswerDto {
  @ApiProperty({ format: 'uuid', description: 'A question of the event.' })
  @IsUUID('all', { message: 'Otázky přihlášky se mezitím změnily.' })
  questionId!: string;

  @ApiProperty({
    format: 'uuid',
    type: String,
    nullable: true,
    description: 'One of its options; null removes the answer.',
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID('all', { message: 'Otázky přihlášky se mezitím změnily.' })
  optionId!: string | null;
}

export class ChangeProposalDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf((_: object, value: unknown) => value !== undefined)
  @Transform(trim)
  @IsString({ message: 'Vyplňte jméno.' })
  @IsNotEmpty({ message: 'Vyplňte jméno.' })
  @MaxLength(100, { message: 'Jméno může mít nejvýše 100 znaků.' })
  firstName?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf((_: object, value: unknown) => value !== undefined)
  @Transform(trim)
  @IsString({ message: 'Vyplňte příjmení.' })
  @IsNotEmpty({ message: 'Vyplňte příjmení.' })
  @MaxLength(100, { message: 'Příjmení může mít nejvýše 100 znaků.' })
  lastName?: string;

  @ApiPropertyOptional({ example: '+420 777 123 456' })
  @ValidateIf((_: object, value: unknown) => value !== undefined)
  @Transform(toE164)
  @IsInternationalPhone()
  phone?: string;

  @ApiPropertyOptional({
    enum: GENDERS,
    nullable: true,
    description:
      'The voluntary answer for accommodation; null clears it back to "not answered".',
  })
  @ValidateIf((_: object, value: unknown) => value !== undefined)
  @IsIn([...GENDERS, null], { message: GENDER_MESSAGE })
  gender?: Gender | null;

  @ApiPropertyOptional({
    type: String,
    maxLength: GENDER_OTHER_MAX_LENGTH,
    nullable: true,
    description:
      'The own words for `gender: other` (this proposal or the stored one), ' +
      'else 400; null removes them. Another answer drops them by itself.',
  })
  @GenderOther('allow')
  genderOther?: string | null;

  @ApiPropertyOptional({
    type: RegistrationNeedsDto,
    description:
      'Transport, diet and health as a whole (F63); left out, they stay. ' +
      'A change of the whole registration, like the names. Sent, every ' +
      'field is required (else 400).',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RegistrationNeedsDto)
  needs?: RegistrationNeedsDto;

  @ApiProperty({ type: [TermMoveDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TermMoveDto)
  moves!: TermMoveDto[];

  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true, message: 'Neplatný termín.' })
  cancelledTermIds!: string[];

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Terms of the same event that are not active in the registration, ' +
      'added next to the current ones (F35-2c). They start `pending` ' +
      'whatever their capacity and are evaluated like a new registration; ' +
      'left out is none.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true, message: 'Neplatný termín.' })
  addedTermIds?: string[];

  @ApiPropertyOptional({
    type: [ChangeAnswerDto],
    description:
      'Answers to the event’s questions (#485); a question left out keeps ' +
      'its answer. 400 `questions_changed` for a question or option the ' +
      'form no longer has, `answer_required` while a required question ' +
      'would stay unanswered.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_QUESTIONS)
  @ValidateNested({ each: true })
  @Type(() => ChangeAnswerDto)
  answers?: ChangeAnswerDto[];

  @ApiPropertyOptional({
    description:
      'The `questionsVersion` of the registration detail the form showed ' +
      '(#485); when the questions changed since, 400 `questions_changed`.',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  questionsVersion?: string;
}

/** The organizer's change (F10-1): made at once, so nothing to expect about approval. */
export class ManagedChangeDto extends ChangeProposalDto {
  @ApiProperty({
    description:
      'The registration version the change was prepared on; a newer one ' +
      'gives 409 `registration_stale`.',
  })
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true, message: 'Neplatný spolubydlící.' })
  roommateRegistrationIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'The wishes the organizer saw when opening the change form.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true, message: 'Neplatný spolubydlící.' })
  expectedRoommateRegistrationIds?: string[];
}

export class SubmitChangeDto extends ChangeProposalDto {
  @ApiPropertyOptional({
    description:
      'Roommate wishes confirmed together with the participant change.',
    type: [String],
    format: 'uuid',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true, message: 'Neplatný spolubydlící.' })
  roommateRegistrationIds?: string[];

  @ApiProperty({
    description:
      'The registration version the proposal was made on; a newer one gives ' +
      '409 `registration_stale`.',
  })
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @ApiProperty({
    description:
      'What the review told the participant: a request for approval (true) ' +
      'or a direct change. A different result gives 409 `approval_changed`.',
  })
  @IsBoolean()
  expectsApproval!: boolean;
}

// ─── Output ─────────────────────────────────────────────────────────────────

export class ChangedValueDto {
  @ApiProperty({ enum: FIELDS })
  field!: ChangeableField;

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'For `gender` one of its values, or null when not answered; for ' +
      '`genderOther` null when there are no own words.',
  })
  original!: string | null;

  @ApiProperty({ nullable: true, type: String })
  proposed!: string | null;
}

export class PlannedTermDto {
  @ApiProperty({ format: 'uuid' })
  termId!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;

  @ApiProperty({ description: 'In haléře.' })
  priceMinor!: number;

  @ApiProperty({ enum: STATES, nullable: true, type: String })
  original!: ParticipationStatus | null;

  @ApiProperty({ enum: STATES, nullable: true, type: String })
  proposed!: ParticipationStatus | null;
}

export class MoneyDto {
  @ApiProperty({ description: 'Σ confirmed terms, in haléře.' })
  dueMinor!: number;

  @ApiProperty()
  paidMinor!: number;

  @ApiProperty({ description: 'Due − paid; negative is an overpayment.' })
  balanceMinor!: number;
}

/** Transport and diet as a change compares them; health is never in a change (#561). */
export class ChangeNeedsDto extends OmitType(RegistrationNeedsDto, [
  'health',
] as const) {
  /** Picks the fields, so no health text in a stored summary can pass. */
  static from(needs: ChangeNeeds): ChangeNeedsDto {
    return changeNeedsOf(needs);
  }
}

export class NeedsChangeDto {
  @ApiProperty({ type: ChangeNeedsDto })
  original!: ChangeNeedsDto;

  @ApiProperty({ type: ChangeNeedsDto })
  proposed!: ChangeNeedsDto;

  static from(change: NeedsChange): NeedsChangeDto {
    return {
      original: ChangeNeedsDto.from(change.original),
      proposed: ChangeNeedsDto.from(change.proposed),
    };
  }
}

export class AnswerChoiceDto {
  @ApiProperty({ format: 'uuid' })
  optionId!: string;

  @ApiProperty()
  label!: string;
}

export class AnswerChangeDto {
  @ApiProperty({ format: 'uuid' })
  questionId!: string;

  @ApiProperty()
  question!: string;

  @ApiProperty({
    type: AnswerChoiceDto,
    nullable: true,
    description: 'Null when not answered before.',
  })
  original!: AnswerChoiceDto | null;

  @ApiProperty({
    type: AnswerChoiceDto,
    nullable: true,
    description: 'Null when the answer is removed.',
  })
  proposed!: AnswerChoiceDto | null;
}

export class ChangeSummaryDto {
  @ApiProperty({ type: [ChangedValueDto] })
  values!: ChangedValueDto[];

  @ApiProperty({
    type: Object,
    nullable: true,
    description:
      'Original and proposed roommate wishes, by registration and name.',
  })
  roommates!: RoommateWishChange | null;

  @ApiProperty({
    type: [AnswerChangeDto],
    description: 'Changed answers to the event’s questions (#485).',
  })
  answers!: AnswerChangeDto[];

  @ApiProperty({
    type: NeedsChangeDto,
    nullable: true,
    description: 'Transport and diet (F63); null when they stay.',
  })
  needs!: NeedsChangeDto | null;

  @ApiProperty({
    enum: ['added', 'changed', 'cleared'],
    nullable: true,
    type: String,
    description:
      'How the health note changed; null when it stayed. The text itself is ' +
      'never part of a change: it is saved at once, without approval (#561).',
  })
  health!: HealthChange | null;

  @ApiProperty({ type: [PlannedTermDto], description: 'By term start.' })
  terms!: PlannedTermDto[];

  @ApiProperty({ type: MoneyDto })
  original!: Money;

  @ApiProperty({ type: MoneyDto })
  proposed!: Money;

  static from(summary: ChangeSummary): ChangeSummaryDto {
    return {
      values: summary.values.map((value) => ({ ...value })),
      roommates: summary.roommates ?? null,
      answers: (summary.answers ?? []).map((change) => ({ ...change })),
      needs: summary.needs && NeedsChangeDto.from(summary.needs),
      health: summary.health ?? null,
      terms: summary.terms.map((term: PlannedTerm) => ({ ...term })),
      original: { ...summary.original },
      proposed: { ...summary.proposed },
    };
  }
}

export class PlannedMoveDto {
  @ApiProperty({ format: 'uuid' })
  fromTermId!: string;

  @ApiProperty({ format: 'uuid' })
  toTermId!: string;

  @ApiProperty({
    enum: STATES,
    description: 'Always `pending`: the organizer decides the new term.',
  })
  resultStatus!: ParticipationStatus;

  @ApiProperty({
    description:
      'The move gives up a confirmed place: send `acceptRelease: true`.',
  })
  requiresReleaseConsent!: boolean;

  static from(move: PlannedMove): PlannedMoveDto {
    return {
      fromTermId: move.fromTermId,
      toTermId: move.toTermId,
      resultStatus: move.resultStatus,
      requiresReleaseConsent: move.requiresReleaseConsent,
    };
  }
}

export class ChangePreviewDto {
  @ApiProperty({ description: 'Send back as `expectedVersion`.' })
  version!: number;

  @ApiProperty({
    description: 'The organizer must approve; send back as `expectsApproval`.',
  })
  requiresApproval!: boolean;

  @ApiProperty({ enum: KINDS, isArray: true })
  kinds!: ChangeKind[];

  @ApiProperty({ type: [PlannedMoveDto] })
  moves!: PlannedMoveDto[];

  @ApiProperty({ type: ChangeSummaryDto })
  summary!: ChangeSummaryDto;

  static fromPlan(plan: ChangePlan, version: number): ChangePreviewDto {
    return {
      version,
      requiresApproval: plan.requiresApproval,
      kinds: plan.kinds,
      moves: plan.moves.map(PlannedMoveDto.from),
      summary: ChangeSummaryDto.from(plan.summary),
    };
  }

  static from({ version, plan }: ChangePreview): ChangePreviewDto {
    return ChangePreviewDto.fromPlan(plan, version);
  }
}

export class ChangeParticipantDto {
  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  email!: string;
}

/** What the organizer's edit form offers beside the registration detail (F10-1). */
export class ChangeFormDto {
  @ApiProperty({
    type: [AvailableTermDto],
    description: 'Every term of the event, by start, with today’s price.',
  })
  availableTerms!: AvailableTermDto[];

  @ApiProperty({
    type: [FormQuestionDto],
    description:
      'The categorical questions of the event’s form, in form order (#485).',
  })
  questions!: FormQuestionDto[];

  @ApiProperty({
    description: 'Version of the questions as shown; a change sends it back.',
  })
  questionsVersion!: string;

  @ApiProperty({
    type: [AnswerInputDto],
    description: 'The answers given; a question without one is not answered.',
  })
  answers!: AnswerInputDto[];

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description:
      'Required questions without an answer: any change but a cancellation ' +
      'alone must answer them.',
  })
  missingAnswers!: string[];

  @ApiProperty({
    description:
      'Rooms are split by gender, so a change other than a cancellation ' +
      'alone needs an answer; "undisclosed" counts.',
  })
  isGenderRequired!: boolean;

  static from({ subject, availableTerms }: ChangeForm): ChangeFormDto {
    return {
      availableTerms: availableTerms.map((term) => ({
        termId: term.id,
        label: term.label,
        startDate: term.startDate,
        endDate: term.endDate,
        priceMinor: term.priceMinor,
      })),
      questions: subject.questions.map(FormQuestionDto.from),
      questionsVersion: questionsVersion({
        questions: subject.questions,
        isGenderRequired: subject.isGenderRequired,
      }),
      answers: subject.answers.map((answer) => ({ ...answer })),
      missingAnswers: missingRequired(subject.questions, subject.answers).map(
        (question) => question.id,
      ),
      isGenderRequired: subject.isGenderRequired,
    };
  }
}

export class ChangeAuthorDto {
  @ApiProperty({
    enum: ['participant', 'organizer'],
    description: 'Who made the change (F10-1).',
  })
  role!: 'participant' | 'organizer';

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The organizer’s name, only in the organizer’s view; null otherwise.',
  })
  name!: string | null;
}

export class RegistrationChangeDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  registrationId!: string;

  @ApiProperty({
    enum: STATUSES,
    description:
      '`applied`: executed at once · `pending`: waits for the organizer · ' +
      '`approved` · `rejected`.',
  })
  status!: (typeof STATUSES)[number];

  @ApiProperty({ enum: KINDS, isArray: true })
  kinds!: ChangeKind[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  decidedAt!: string | null;

  @ApiProperty({
    type: ChangeSummaryDto,
    description:
      'Worked out against today’s prices while pending, frozen once decided.',
  })
  summary!: ChangeSummaryDto;

  @ApiProperty({
    description:
      'Pending, and the registration changed after the proposal was made: ' +
      'approving is refused (409 `registration_stale`); it can only be rejected.',
  })
  isStale!: boolean;

  @ApiProperty({ type: ChangeParticipantDto })
  participant!: ChangeParticipantDto;

  @ApiProperty({ type: ChangeAuthorDto })
  author!: ChangeAuthorDto;

  /** `forOrganizer` names the organizer who made a change; a participant sees only the role. */
  static from(
    model: RegistrationChangeModel,
    forOrganizer = false,
  ): RegistrationChangeDto {
    return {
      id: model.id,
      registrationId: model.registrationId,
      status: model.status,
      kinds: model.kinds,
      createdAt: model.createdAt.toISOString(),
      decidedAt: model.decidedAt?.toISOString() ?? null,
      summary: ChangeSummaryDto.from(model.summary),
      isStale: model.isStale,
      participant: { ...model.registration },
      author: model.author
        ? { role: 'organizer', name: forOrganizer ? model.author.name : null }
        : { role: 'participant', name: null },
    };
  }
}

export class RegistrationChangeListDto {
  @ApiProperty({ type: [RegistrationChangeDto] })
  changes!: RegistrationChangeDto[];

  static from(
    models: RegistrationChangeModel[],
    forOrganizer = false,
  ): RegistrationChangeListDto {
    return {
      changes: models.map((model) =>
        RegistrationChangeDto.from(model, forOrganizer),
      ),
    };
  }
}

export class SubmittedChangeDto {
  @ApiProperty({
    enum: ['applied', 'requested', 'roommates_applied'],
    description:
      '`applied`: the change is made · `requested`: it waits for approval.',
  })
  outcome!: 'applied' | 'requested' | 'roommates_applied';

  @ApiPropertyOptional({ type: RegistrationChangeDto })
  change?: RegistrationChangeDto;
}
