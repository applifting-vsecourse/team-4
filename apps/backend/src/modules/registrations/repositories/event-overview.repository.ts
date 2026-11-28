import { PrismaService } from '@/core/prisma/prisma.service';
import { fromDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { EventOverviewInput } from '@/modules/registrations/domain/event-overview';
import { Injectable } from '@nestjs/common';

@Injectable()
export class EventOverviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What Přehled is derived from (F36); null for a foreign or missing event. */
  async findInput(scope: EventScope): Promise<EventOverviewInput | null> {
    const [event, pendingRequestCount] = await this.prisma.$transaction([
      this.prisma.event.findFirst({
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
              roomAvailabilities: {
                select: { isAvailable: true, baseBeds: true, extraBeds: true },
              },
              roomPlacements: { select: { registrationId: true } },
            },
          },
          registrations: {
            select: {
              id: true,
              terms: {
                select: { termId: true, status: true, priceMinor: true },
              },
              payments: { select: { amountMinor: true } },
            },
          },
        },
      }),
      this.prisma.registrationChange.count({
        // Read only when the event above is the caller's.
        where: { eventId: scope.eventId, status: 'pending' },
      }),
    ]);
    if (!event) return null;
    return {
      terms: event.terms.map((term) => ({
        id: term.id,
        label: term.label,
        startDate: fromDate(term.startDate),
        endDate: fromDate(term.endDate),
        rooms: term.roomAvailabilities,
        placedRegistrationIds: term.roomPlacements.map(
          (placement) => placement.registrationId,
        ),
      })),
      registrations: event.registrations.map((registration) => ({
        id: registration.id,
        terms: registration.terms,
        paidMinor: registration.payments.reduce(
          (sum, payment) => sum + payment.amountMinor,
          0,
        ),
      })),
      pendingRequestCount,
    };
  }
}
