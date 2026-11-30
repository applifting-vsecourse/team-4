import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  TermTrips,
  transportTrips,
} from '@/modules/registrations/domain/transport-trips';
import { TransportRepository } from '@/modules/registrations/repositories/transport.repository';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class TransportService {
  constructor(private readonly repository: TransportRepository) {}

  /** A foreign event looks the same as a missing one (S2-03). */
  async trips(scope: EventScope): Promise<TermTrips[]> {
    const input = await this.repository.findInput(scope);
    if (!input) throw new NotFoundException('Záznam není dostupný');
    return transportTrips(input.terms, input.registrations);
  }
}
