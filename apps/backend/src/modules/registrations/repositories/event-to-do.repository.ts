import { PrismaService } from '@/core/prisma/prisma.service';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  EventToDoInput,
  FAILED_EMAIL_LIMIT,
  FailedEmails,
} from '@/modules/registrations/domain/event-to-do';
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
      failedEmails: await this.findFailedEmails(scope.eventId),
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

  /**
   * Registrations whose message failed for good. A failure is settled by a
   * later accepted message of the same type to the same registration; the
   * list is bounded, `total` is not. Only ids and names leave: never the
   * error text, the address or the content. The event is the caller's (see
   * `findInput`).
   */
  private async findFailedEmails(eventId: string): Promise<FailedEmails> {
    const rows = await this.prisma.$queryRaw<
      {
        registrationId: string;
        firstName: string;
        lastName: string;
        failedCount: number;
        total: number;
      }[]
    >`
      SELECT r."id" AS "registrationId", r."firstName", r."lastName",
             count(*)::int AS "failedCount",
             (count(*) OVER ())::int AS "total"
      FROM "email_delivery" d
      JOIN "registration" r ON r."id" = d."registrationId"
      WHERE r."eventId" = ${eventId}::uuid
        AND d."status" = 'failed'
        AND NOT EXISTS (
          SELECT 1 FROM "email_delivery" a
          WHERE a."registrationId" = d."registrationId"
            AND a."type" = d."type"
            AND a."status" = 'accepted'
            AND a."createdAt" > d."createdAt")
      GROUP BY r."id"
      ORDER BY max(d."updatedAt") DESC, r."id"
      LIMIT ${FAILED_EMAIL_LIMIT}`;
    return {
      total: rows[0]?.total ?? 0,
      registrations: rows.map((row) => ({
        registrationId: row.registrationId,
        firstName: row.firstName,
        lastName: row.lastName,
        failedCount: row.failedCount,
      })),
    };
  }
}
