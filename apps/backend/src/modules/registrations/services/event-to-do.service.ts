import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  EventToDo,
  eventToDo,
} from '@/modules/registrations/domain/event-to-do';
import { EventToDoRepository } from '@/modules/registrations/repositories/event-to-do.repository';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class EventToDoService {
  constructor(private readonly repository: EventToDoRepository) {}

  /** A foreign event looks the same as a missing one (S2-03). */
  async get(scope: EventScope): Promise<EventToDo> {
    const input = await this.repository.findInput(scope);
    if (!input) throw new NotFoundException('Záznam není dostupný');
    return eventToDo(input);
  }
}
