import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  TermTrips,
  transportTrips,
  travelsOn,
  TripBoarding,
} from '@/modules/registrations/domain/transport-trips';
import { TransportRepository } from '@/modules/registrations/repositories/transport.repository';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

/** A foreign event looks the same as a missing one (S2-03). */
const notAvailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');

const notOnTrip = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'transport_traveller_not_on_trip',
    message: 'Nástup se neuložil: cestující už v seznamu této jízdy není.',
  });

@Injectable()
export class TransportService {
  constructor(private readonly repository: TransportRepository) {}

  async trips(scope: EventScope): Promise<TermTrips[]> {
    const input = await this.repository.findInput(scope);
    if (!input) throw notAvailable();
    return transportTrips(input.terms, input.registrations, input.boardings);
  }

  /**
   * Marks or unmarks a traveller as boarded on one journey (S6-02). Only
   * someone on the journey's shared list as it is now, on the same date, can
   * be marked, so a stale list never marks another journey. It changes no
   * participation, payment, capacity or room.
   */
  async setBoarded(
    scope: EventScope,
    boarding: TripBoarding,
    isBoarded: boolean,
  ): Promise<{ isBoarded: boolean }> {
    const trips = await this.trips(scope);
    if (!trips.some((term) => term.id === boarding.termId)) {
      throw notAvailable();
    }
    if (!travelsOn(trips, boarding)) throw notOnTrip();
    if (isBoarded) {
      await this.repository.markBoarded(scope.eventId, boarding, scope.ownerId);
    } else {
      await this.repository.unmarkBoarded(scope.eventId, boarding);
    }
    return { isBoarded };
  }
}
