import {
  EventToDo,
  FailedEmailRegistration,
  FailedEmails,
  TermToDo,
} from '@/modules/registrations/domain/event-to-do';
import { ApiProperty } from '@nestjs/swagger';

export class TermToDoDto {
  @ApiProperty({ format: 'uuid' })
  termId!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty({ description: 'Participations waiting for the evaluation.' })
  pending!: number;

  @ApiProperty({
    description: 'Confirmed participations without a saved room.',
  })
  unplaced!: number;

  static from(term: TermToDo): TermToDoDto {
    return Object.assign(new TermToDoDto(), term);
  }
}

export class FailedEmailRegistrationDto {
  @ApiProperty({ format: 'uuid' })
  registrationId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ description: 'Failed messages not replaced by a later one.' })
  failedCount!: number;

  static from(row: FailedEmailRegistration): FailedEmailRegistrationDto {
    return Object.assign(new FailedEmailRegistrationDto(), row);
  }
}

export class FailedEmailsDto {
  @ApiProperty({
    type: [FailedEmailRegistrationDto],
    description: 'The latest failure first; bounded, see `total`.',
  })
  registrations!: FailedEmailRegistrationDto[];

  @ApiProperty({ description: 'All registrations with a failed message.' })
  total!: number;

  static from(failed: FailedEmails): FailedEmailsDto {
    return Object.assign(new FailedEmailsDto(), {
      total: failed.total,
      registrations: failed.registrations.map((row) =>
        FailedEmailRegistrationDto.from(row),
      ),
    });
  }
}

export class EventToDoDto {
  @ApiProperty({
    description: 'Participant change requests waiting for a decision.',
  })
  pendingRequestCount!: number;

  @ApiProperty({ type: [TermToDoDto], description: 'By start.' })
  terms!: TermToDoDto[];

  @ApiProperty({
    type: FailedEmailsDto,
    description:
      'Transactional e-mails that could not be sent, by registration.',
  })
  failedEmails!: FailedEmailsDto;

  static from(toDo: EventToDo): EventToDoDto {
    return Object.assign(new EventToDoDto(), {
      pendingRequestCount: toDo.pendingRequestCount,
      terms: toDo.terms.map((term) => TermToDoDto.from(term)),
      failedEmails: FailedEmailsDto.from(toDo.failedEmails),
    });
  }
}
