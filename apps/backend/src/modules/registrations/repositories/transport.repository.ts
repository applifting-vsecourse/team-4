import { PrismaService } from '@/core/prisma/prisma.service';
import { fromDate, toDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  TripBoarding,
  TripRegistration,
  TripTerm,
} from '@/modules/registrations/domain/transport-trips';
import { Injectable } from '@nestjs/common';

export type TransportInput = {
  terms: TripTerm[];
  registrations: TripRegistration[];
  boardings: TripBoarding[];
};

@Injectable()
export class TransportRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What Doprava is derived from (S5-03); null for a foreign or missing event. */
  async findInput(scope: EventScope): Promise<TransportInput | null> {
    const event = await this.prisma.event.findFirst({
      where: {
        id: scope.eventId,
        organizationId: scope.organizationId,
        organization: { ownerId: scope.ownerId },
      },
      select: {
        terms: {
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            label: true,
            startDate: true,
            endDate: true,
            transportBoardings: {
              select: { registrationId: true, direction: true, tripDate: true },
            },
          },
        },
        registrations: {
          // Only who holds a confirmed place travels.
          where: { terms: { some: { status: 'confirmed' } } },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            transportThere: true,
            transportThereNote: true,
            transportBack: true,
            transportBackNote: true,
            terms: {
              where: { status: 'confirmed' },
              select: { termId: true },
            },
          },
        },
      },
    });
    if (!event) return null;
    return {
      terms: event.terms.map((term) => ({
        id: term.id,
        label: term.label,
        startDate: fromDate(term.startDate),
        endDate: fromDate(term.endDate),
      })),
      registrations: event.registrations.map(({ terms, ...registration }) => ({
        ...registration,
        confirmedTermIds: terms.map((term) => term.termId),
      })),
      boardings: event.terms.flatMap((term) =>
        term.transportBoardings.map((boarding) => ({
          registrationId: boarding.registrationId,
          termId: term.id,
          direction: boarding.direction,
          tripDate: fromDate(boarding.tripDate),
        })),
      ),
    };
  }

  /**
   * Marks the traveller as boarded on the journey (S6-02); marking again
   * keeps who marked it first and when. The event is the caller's.
   */
  async markBoarded(
    eventId: string,
    boarding: TripBoarding,
    boardedById: string,
  ): Promise<void> {
    await this.prisma.transportBoarding.createMany({
      data: [
        {
          eventId,
          registrationId: boarding.registrationId,
          termId: boarding.termId,
          direction: boarding.direction,
          tripDate: toDate(boarding.tripDate),
          boardedById,
        },
      ],
      skipDuplicates: true,
    });
  }

  /** Takes the mark back; nothing happens when there is none. */
  async unmarkBoarded(eventId: string, boarding: TripBoarding): Promise<void> {
    await this.prisma.transportBoarding.deleteMany({
      where: {
        eventId,
        registrationId: boarding.registrationId,
        termId: boarding.termId,
        direction: boarding.direction,
        tripDate: toDate(boarding.tripDate),
      },
    });
  }
}
