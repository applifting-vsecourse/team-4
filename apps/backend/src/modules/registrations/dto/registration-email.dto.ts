import { EMAIL_FAILURE_CODES } from '@/core/email/delivery-policy';
import { RegistrationEmail } from '@/modules/registrations/repositories/registration-emails.repository';
import { ApiProperty } from '@nestjs/swagger';

const TYPES = [
  'registration_confirmation',
  'participant_magic_link',
  'participant_update',
] as const;
const STATUSES = ['pending', 'sending', 'accepted', 'failed'] as const;

export class RegistrationEmailDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: TYPES })
  type!: (typeof TYPES)[number];

  @ApiProperty()
  recipientEmail!: string;

  @ApiProperty({
    enum: STATUSES,
    description:
      '`accepted` means the provider took the message, not that it reached ' +
      'a mailbox. `pending` is waiting to be sent or retried.',
  })
  status!: (typeof STATUSES)[number];

  @ApiProperty({ description: 'Attempts started so far.' })
  attempts!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({
    format: 'date-time',
    nullable: true,
    description: 'The next attempt of a message waiting to be retried.',
  })
  nextAttemptAt!: string | null;

  @ApiProperty({
    enum: EMAIL_FAILURE_CODES,
    nullable: true,
    description: 'Why the last attempt failed; never provider text.',
  })
  failureCode!: string | null;

  static from(email: RegistrationEmail): RegistrationEmailDto {
    return Object.assign(new RegistrationEmailDto(), {
      ...email,
      createdAt: email.createdAt.toISOString(),
      updatedAt: email.updatedAt.toISOString(),
      nextAttemptAt: email.nextAttemptAt?.toISOString() ?? null,
    });
  }
}

export class RegistrationEmailListDto {
  @ApiProperty({
    type: [RegistrationEmailDto],
    description: 'Newest first, at most the latest 50.',
  })
  emails!: RegistrationEmailDto[];

  static from(emails: RegistrationEmail[]): RegistrationEmailListDto {
    return Object.assign(new RegistrationEmailListDto(), {
      emails: emails.map((email) => RegistrationEmailDto.from(email)),
    });
  }
}
