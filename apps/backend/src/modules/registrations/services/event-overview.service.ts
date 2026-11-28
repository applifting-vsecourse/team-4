import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  EventOverview,
  eventOverview,
} from '@/modules/registrations/domain/event-overview';
import { EventOverviewRepository } from '@/modules/registrations/repositories/event-overview.repository';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class EventOverviewService {
  constructor(private readonly repository: EventOverviewRepository) {}

  /** A foreign event looks the same as a missing one (S2-03). */
  async get(scope: EventScope): Promise<EventOverview> {
    const input = await this.repository.findInput(scope);
    if (!input) throw new NotFoundException('Záznam není dostupný');
    return eventOverview(input);
  }
}
