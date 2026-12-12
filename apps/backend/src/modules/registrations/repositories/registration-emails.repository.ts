import { EMAIL_FAILURE_CODES } from '@/core/email/delivery-policy';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EmailDeliveryStatus, EmailType } from '@/generated/prisma/client';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { Injectable } from '@nestjs/common';

/** The most recent messages shown for one registration. */
export const REGISTRATION_EMAIL_LIMIT = 50;

export type RegistrationEmail = {
  id: string;
  type: EmailType;
  recipientEmail: string;
  status: EmailDeliveryStatus;
  attempts: number;
  createdAt: Date;
  /** When the last attempt or the final state happened. */
  updatedAt: Date;
  /** The next attempt of a message that is waiting to be retried. */
  nextAttemptAt: Date | null;
  /** Why the last attempt failed, a code without provider text. */
  failureCode: string | null;
};

@Injectable()
export class RegistrationEmailsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The messages of a registration of the caller's event, newest first; null
   * for a foreign or missing one. Provider text, tokens, the message body and
   * the stored payload are never selected.
   */
  async findAll(
    scope: EventScope,
    registrationId: string,
  ): Promise<RegistrationEmail[] | null> {
    const registration = await this.prisma.registration.findFirst({
      where: {
        id: registrationId,
        eventId: scope.eventId,
        organizationId: scope.organizationId,
        organization: { ownerId: scope.ownerId },
      },
      select: {
        emails: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: REGISTRATION_EMAIL_LIMIT,
          select: {
            id: true,
            type: true,
            recipientEmail: true,
            status: true,
            attempts: true,
            createdAt: true,
            updatedAt: true,
            nextAttemptAt: true,
            errorCode: true,
          },
        },
      },
    });
    if (!registration) return null;
    return registration.emails.map(({ errorCode, ...email }) => ({
      ...email,
      failureCode:
        errorCode === null
          ? null
          : (EMAIL_FAILURE_CODES.find((code) => code === errorCode) ??
            'unknown'),
    }));
  }
}
