import {
  EventToDo,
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

export class EventToDoDto {
  @ApiProperty({
    description: 'Participant change requests waiting for a decision.',
  })
  pendingRequestCount!: number;

  @ApiProperty({ type: [TermToDoDto], description: 'By start.' })
  terms!: TermToDoDto[];

  static from(toDo: EventToDo): EventToDoDto {
    return Object.assign(new EventToDoDto(), {
      pendingRequestCount: toDo.pendingRequestCount,
      terms: toDo.terms.map((term) => TermToDoDto.from(term)),
    });
  }
}
