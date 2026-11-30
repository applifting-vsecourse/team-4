import { PrismaService } from '@/core/prisma/prisma.service';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { EventToDoInput } from '@/modules/registrations/domain/event-to-do';
import { Injectable } from '@nestjs/common';

@Injectable()
export class EventToDoRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What K vyřízení is derived from (F36); null for a foreign or missing event. */
  async findInput(scope: EventScope): Promise<EventToDoInput | null> {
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
              registrationTerms: {
                where: { status: { in: ['pending', 'confirmed'] } },
                select: { registrationId: true, status: true },
              },
              roomPlacements: { select: { registrationId: true } },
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
        participations: term.registrationTerms,
        placedRegistrationIds: term.roomPlacements.map(
          (placement) => placement.registrationId,
        ),
      })),
      pendingRequestCount,
    };
  }
}
