import { PrismaService } from '@/core/prisma/prisma.service';
import { fromDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  TripRegistration,
  TripTerm,
} from '@/modules/registrations/domain/transport-trips';
import { Injectable } from '@nestjs/common';

export type TransportInput = {
  terms: TripTerm[];
  registrations: TripRegistration[];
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
          select: { id: true, label: true, startDate: true, endDate: true },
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
    };
  }
}
