import { PrismaService } from '@/core/prisma/prisma.service';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { ChangeProposal } from '@/modules/registrations/domain/registration-change';
import { RegistrationChangesRepository } from '@/modules/registrations/repositories/registration-changes.repository';
import { INestApplication } from '@nestjs/common';

/**
 * The organizer's change of a registration (F10-1) the way the API makes it,
 * on the version the registration has now. Throws unless it is applied.
 */
export const organizerChange = async (
  app: INestApplication,
  scope: EventScope,
  registrationId: string,
  proposal: Partial<ChangeProposal>,
): Promise<void> => {
  const prisma = app.get(PrismaService);
  const { version } = await prisma.registration.findUniqueOrThrow({
    where: { id: registrationId },
    select: { version: true },
  });
  // Only the database is needed: the module under test may not provide it.
  const outcome = await new RegistrationChangesRepository(prisma).submitManaged(
    scope,
    registrationId,
    {
      proposal: { moves: [], cancelledTermIds: [], ...proposal },
      expectedVersion: version,
    },
    scope.ownerId,
    new Date(),
  );
  if (outcome.kind !== 'applied')
    throw new Error(`The organizer's change was refused: ${outcome.kind}`);
};
