import {
  DIET_CHOICES,
  DIET_NOTE_MAX,
  DietChoice,
  HEALTH_MAX,
  RegistrationNeeds,
  TRANSPORT_CHOICES,
  TRANSPORT_NOTE_MAX,
  TransportChoice,
} from '@/modules/registrations/domain/registration-needs';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  MaxLength,
  Validate,
  ValidateIf,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

// Not shared with registration-input.dto, which imports this file.
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const DIET_EXCLUSIVE_MESSAGE =
  '„Bez omezení“ nejde vybrat spolu s jinou volbou stravy.';

/** "Bez omezení" and a predefined diet choice cannot be stored together. */
@ValidatorConstraint({ name: 'dietExclusive' })
class DietExclusive implements ValidatorConstraintInterface {
  validate(diet: unknown, args: ValidationArguments): boolean {
    const needs = args.object as Partial<RegistrationNeeds>;
    return !(
      needs.hasNoDietRestriction === true &&
      Array.isArray(diet) &&
      diet.length > 0
    );
  }

  defaultMessage(): string {
    return DIET_EXCLUSIVE_MESSAGE;
  }
}

/** Transport each way (S5-03), diet and health (F63); "" is not provided. */
export class RegistrationNeedsDto implements RegistrationNeeds {
  @ApiProperty({
    enum: TRANSPORT_CHOICES,
    nullable: true,
    type: String,
    description:
      'Transport there (S5-03). Required on a new registration; a change ' +
      'cannot clear a chosen way.',
  })
  @ValidateIf((_: object, value: unknown) => value !== null)
  @IsIn(TRANSPORT_CHOICES, { message: 'Neplatná volba dopravy.' })
  transportThere!: TransportChoice | null;

  @ApiProperty({ maxLength: TRANSPORT_NOTE_MAX })
  @Transform(trim)
  @IsString()
  @MaxLength(TRANSPORT_NOTE_MAX, {
    message: `Poznámka k dopravě tam může mít nejvýše ${TRANSPORT_NOTE_MAX} znaků.`,
  })
  transportThereNote!: string;

  @ApiProperty({
    enum: TRANSPORT_CHOICES,
    nullable: true,
    type: String,
    description: 'Transport back, as `transportThere`.',
  })
  @ValidateIf((_: object, value: unknown) => value !== null)
  @IsIn(TRANSPORT_CHOICES, { message: 'Neplatná volba dopravy.' })
  transportBack!: TransportChoice | null;

  @ApiProperty({ maxLength: TRANSPORT_NOTE_MAX })
  @Transform(trim)
  @IsString()
  @MaxLength(TRANSPORT_NOTE_MAX, {
    message: `Poznámka k dopravě zpět může mít nejvýše ${TRANSPORT_NOTE_MAX} znaků.`,
  })
  transportBackNote!: string;

  @ApiProperty({
    description: 'Explicit "Bez omezení"; false with any `diet` choice.',
  })
  @IsBoolean()
  hasNoDietRestriction!: boolean;

  @ApiProperty({
    enum: DIET_CHOICES,
    isArray: true,
    description:
      'Combinable. Together with `hasNoDietRestriction` gives 400 ' +
      '(`field`: `diet`).',
  })
  @IsArray()
  @ArrayUnique({ message: 'Volba stravy je vybraná víckrát.' })
  @IsIn(DIET_CHOICES, { each: true, message: 'Neplatná volba stravy.' })
  @Validate(DietExclusive)
  diet!: DietChoice[];

  @ApiProperty({ maxLength: DIET_NOTE_MAX })
  @Transform(trim)
  @IsString()
  @MaxLength(DIET_NOTE_MAX, {
    message: `Vlastní text ke stravě může mít nejvýše ${DIET_NOTE_MAX} znaků.`,
  })
  dietNote!: string;

  @ApiProperty({ maxLength: HEALTH_MAX })
  @Transform(trim)
  @IsString()
  @MaxLength(HEALTH_MAX, {
    message: `Zdravotní omezení mohou mít nejvýše ${HEALTH_MAX} znaků.`,
  })
  health!: string;

  static from(needs: RegistrationNeeds): RegistrationNeedsDto {
    return { ...needs, diet: [...needs.diet] };
  }
}
