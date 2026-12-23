import { Prisma } from '@/generated/prisma/client';

/**
 * Who may manage what an organizer reaches: today the owner of the
 * organization (data-model.md §3.2). Every repository filters through these
 * predicates, so a change of the rule, such as members or roles, is made here
 * once instead of in each query.
 */

/** Every lookup carries the organization and the caller (data-model.md §3.2). */
export type EventScope = {
  organizationId: string;
  ownerId: string;
  eventId: string;
};

/** Organizations the user manages. */
export const organizerOrganization = (
  userId: string,
): Prisma.OrganizationWhereInput => ({ ownerId: userId });

/** The scope's event, in an organization the caller manages. */
export const organizerEvent = (scope: EventScope): Prisma.EventWhereInput => ({
  id: scope.eventId,
  organizationId: scope.organizationId,
  organization: organizerOrganization(scope.ownerId),
});

/** Registrations of the scope's event, in an organization the caller manages. */
export const organizerRegistration = (
  scope: EventScope,
): Prisma.RegistrationWhereInput => ({
  eventId: scope.eventId,
  organizationId: scope.organizationId,
  event: organizerEvent(scope),
});

/**
 * `organizerEvent` for raw SQL, on the `event` row aliased `event`. The alias
 * is spliced in as written, so it must be a constant of the query.
 */
export const organizerEventSql = (
  scope: EventScope,
  event: string,
): Prisma.Sql => {
  const e = Prisma.raw(event);
  return Prisma.sql`${e}."id" = ${scope.eventId}::uuid
    AND ${e}."organizationId" = ${scope.organizationId}::uuid
    AND EXISTS (
      SELECT 1 FROM "organization" organizer_org
      WHERE organizer_org."id" = ${e}."organizationId"
        AND organizer_org."ownerId" = ${scope.ownerId}
    )`;
};
