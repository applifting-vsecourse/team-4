import {
  Gender,
  GENDER_OTHER_MAX_LENGTH,
  GENDERS,
} from '@/modules/registrations/domain/gender';
import { MAX_QUESTIONS } from '@/modules/registrations/domain/questions';
import {
  hasTransport,
  RegistrationNeeds,
} from '@/modules/registrations/domain/registration-needs';
import { RegistrationNeedsDto } from '@/modules/registrations/dto/registration-needs.dto';
import { AnswerInputDto } from '@/modules/registrations/dto/registration-questions.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateBy,
  ValidateIf,
  ValidateNested,
  ValidationArguments,
} from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * A valid international number becomes E.164 ("+420 777 123 456" →
 * "+420777123456"); anything else stays as typed and fails the E.164 check.
 * Without a leading "+" there is no country to read it in, so it is invalid.
 */
export const toE164 = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('+')) return trimmed;
  const phone = parsePhoneNumberFromString(trimmed);
  return phone?.isValid() ? phone.number : trimmed;
};

export const PHONE_MESSAGE =
  'Zadejte telefon s mezinárodní předvolbou, např. +420 777 123 456.';

/**
 * A number `toE164` made valid: E.164 that libphonenumber reads as a real
 * number, so a well-formed but unassigned prefix such as "+999…" is refused.
 * The frontend applies the same rule.
 */
export const IsInternationalPhone = () =>
  applyDecorators(
    IsString({ message: PHONE_MESSAGE }),
    ValidateBy(
      {
        name: 'isInternationalPhone',
        validator: {
          validate: (value: unknown) =>
            typeof value === 'string' &&
            /^\+[1-9]\d{6,14}$/.test(value) &&
            parsePhoneNumberFromString(value)?.isValid() === true,
        },
      },
      { message: PHONE_MESSAGE },
    ),
  );

export const GENDER_MESSAGE = 'Vyberte jednu z nabízených odpovědí.';

export const TRANSPORT_REQUIRED_MESSAGE =
  'Vyberte vlastní, nebo společnou dopravu tam i zpět.';

const GENDER_OTHER_LENGTH_MESSAGE = `Vlastní odpověď může mít nejvýše ${GENDER_OTHER_MAX_LENGTH} znaků.`;
export const GENDER_OTHER_MESSAGE =
  'Vlastní odpověď lze uvést jen u „Jiná odpověď“.';

/** Trimmed; an empty answer is no answer (null). */
const trimToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/**
 * The own words for "Jiná odpověď" (F64): a string or null, and only beside
 * `gender: 'other'`. Where the DTO may leave the gender out (a change
 * proposal), `missingGender` lets the domain check it against the stored one.
 */
export const GenderOther = (
  missingGender: 'reject' | 'allow' = 'reject',
): PropertyDecorator =>
  applyDecorators(
    Transform(trimToNull),
    // Left out or null is no words; they need no check.
    ValidateIf((_: object, value: unknown) => value != null),
    ValidateBy({
      name: 'genderOther',
      validator: {
        validate: (_: unknown, args?: ValidationArguments) => {
          const { gender } = args?.object as { gender?: unknown };
          return (
            gender === 'other' ||
            (missingGender === 'allow' && gender === undefined)
          );
        },
        defaultMessage: () => GENDER_OTHER_MESSAGE,
      },
    }),
    IsString({ message: GENDER_OTHER_LENGTH_MESSAGE }),
    MaxLength(GENDER_OTHER_MAX_LENGTH, {
      message: GENDER_OTHER_LENGTH_MESSAGE,
    }),
  );

/** The fixed form of an adult participant (S2-07). */
export class RegistrationInputDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Generated when the form opens and sent with every retry. The same key ' +
      'and content return the saved result (200); the same key with other ' +
      'content gives 409 `submission_key_reused`.',
  })
  @IsUUID('all', { message: 'Neplatný identifikátor odeslání.' })
  submissionKey!: string;

  @ApiProperty({ maxLength: 100, example: 'Jana' })
  @Transform(trim)
  @IsString({ message: 'Vyplňte jméno.' })
  @IsNotEmpty({ message: 'Vyplňte jméno.' })
  @MaxLength(100, { message: 'Jméno může mít nejvýše 100 znaků.' })
  firstName!: string;

  @ApiProperty({ maxLength: 100, example: 'Nováková' })
  @Transform(trim)
  @IsString({ message: 'Vyplňte příjmení.' })
  @IsNotEmpty({ message: 'Vyplňte příjmení.' })
  @MaxLength(100, { message: 'Příjmení může mít nejvýše 100 znaků.' })
  lastName!: string;

  @ApiProperty({
    maxLength: 320,
    example: 'jana@example.com',
    description:
      'Trimmed. One registration per e-mail and event, ignoring case: 409 ' +
      '`already_registered`, without any data of the existing registration.',
  })
  @Transform(trim)
  @IsEmail({}, { message: 'Zadejte platný e-mail.' })
  @MaxLength(320, { message: 'E-mail může mít nejvýše 320 znaků.' })
  email!: string;

  @ApiProperty({
    example: '+420 777 123 456',
    description:
      'With the international prefix, any country, spaces allowed. Stored in E.164.',
  })
  @Transform(toE164)
  @IsInternationalPhone()
  phone!: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description:
      'At least one term of this event. A term of another event gives 400 `term_unknown`.',
  })
  @IsArray({ message: 'Vyberte alespoň jeden termín.' })
  @ArrayNotEmpty({ message: 'Vyberte alespoň jeden termín.' })
  @ArrayMaxSize(100, { message: 'Vyberte nejvýše 100 termínů.' })
  @ArrayUnique({ message: 'Termín je vybraný víckrát.' })
  @IsUUID('all', { each: true, message: 'Neplatný termín.' })
  termIds!: string[];

  @ApiProperty({
    type: RegistrationNeedsDto,
    description:
      'Transport each way (S5-03), diet and health (F63), once for the ' +
      'whole registration. Every field is required; both transport ways ' +
      'must be chosen (else 400).',
  })
  @IsDefined({ message: TRANSPORT_REQUIRED_MESSAGE })
  @ValidateNested()
  @Type(() => RegistrationNeedsDto)
  @ValidateBy(
    {
      name: 'transportChosen',
      validator: {
        validate: (needs: unknown) =>
          typeof needs === 'object' &&
          needs !== null &&
          hasTransport(needs as RegistrationNeeds),
      },
    },
    { message: TRANSPORT_REQUIRED_MESSAGE },
  )
  needs!: RegistrationNeedsDto;

  @ApiPropertyOptional({
    enum: GENDERS,
    nullable: true,
    description:
      'Voluntary answer for accommodation, one value. Left out or null is ' +
      '"not answered", which differs from `undisclosed`.',
  })
  @IsOptional()
  @IsIn(GENDERS, { message: GENDER_MESSAGE })
  gender?: Gender | null;

  @ApiPropertyOptional({
    type: String,
    maxLength: GENDER_OTHER_MAX_LENGTH,
    nullable: true,
    description:
      'Voluntary own words for `gender: other`, and only with it (else 400). ' +
      'Trimmed; empty is null.',
  })
  @GenderOther()
  genderOther?: string | null;

  @ApiPropertyOptional({
    type: [AnswerInputDto],
    description:
      'One option per categorical question of the event (#485). A required ' +
      'question needs one (400 `answer_required`); a question or option the ' +
      'form no longer has gives 409 `questions_changed`.',
  })
  @IsOptional()
  @IsArray({ message: 'Odpovědi na otázky nejsou platné.' })
  @ArrayMaxSize(MAX_QUESTIONS, { message: 'Odpovědi na otázky nejsou platné.' })
  @ValidateNested({ each: true })
  @Type(() => AnswerInputDto)
  answers?: AnswerInputDto[];

  @ApiPropertyOptional({
    description:
      'The `questionsVersion` of the public event the form showed (#485); ' +
      'when the questions changed since, 409 `questions_changed`.',
    maxLength: 64,
  })
  @IsOptional()
  @IsString({ message: 'Verze otázek není platná.' })
  @MaxLength(64, { message: 'Verze otázek není platná.' })
  questionsVersion?: string;

  @ApiPropertyOptional({
    type: Boolean,
    description:
      'The participant confirms having read the event participation terms (F07). ' +
      'Required as `true` only while the event has such terms (else 400 ' +
      '`conditions_unconfirmed`); ignored otherwise. Not stored.',
  })
  @IsOptional()
  @IsBoolean({ message: 'Potvrzení podmínek musí být ano nebo ne.' })
  conditionsConfirmed?: boolean;
}
