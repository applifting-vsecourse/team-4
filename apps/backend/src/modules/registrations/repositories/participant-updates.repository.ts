import { PrismaService } from '@/core/prisma/prisma.service';
import { ResultEventPayload } from '@/modules/accommodation/domain/term-decision';
import {
  ParticipantUpdatePayload,
  resultReason,
} from '@/modules/registrations/domain/participant-update';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import { Injectable } from '@nestjs/common';

export type ClaimedUpdate = {
  deliveryId: string;
  /** The registration the message is about; its link opens it. */
  registrationId: string | null;
  /** Null when the delivery has no account; sending then fails explicitly. */
  accountId: string | null;
  recipient: string;
  /** Opens the payment page; read when sending, never kept in the payload. */
  paymentToken: string | null;
  update: ParticipantUpdatePayload;
};

export type ResultEvent = {
  id: string;
  registrationId: string;
  payload: ResultEventPayload;
};

/** One result event is mailed once: the key is its id. */
export const resultKey = (eventId: string): string => `result:${eventId}`;

@Injectable()
export class ParticipantUpdatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The content of a delivery this caller has claimed (see
   * `EmailDeliveriesRepository.claim`); null when it is not an update.
   */
  async load(deliveryId: string): Promise<ClaimedUpdate | null> {
    const row = await this.prisma.emailDelivery.findUnique({
      where: { id: deliveryId },
      select: {
        type: true,
        recipientEmail: true,
        participantAccountId: true,
        payload: true,
        registration: { select: { id: true, paymentToken: true } },
      },
    });
    if (row?.type !== 'participant_update') return null;
    return {
      deliveryId,
      registrationId: row.registration?.id ?? null,
      accountId: row.participantAccountId,
      recipient: row.recipientEmail,
      paymentToken: row.registration?.paymentToken ?? null,
      update: row.payload as unknown as ParticipantUpdatePayload,
    };
  }

  /**
   * Decision results (S3-02) that have no delivery yet, oldest first. The
   * delivery row is the only mark: the S3-02 table is read, never changed.
   */
  async findUnmailedResults(limit: number): Promise<ResultEvent[]> {
    const rows = await this.prisma.$queryRaw<
      { id: string; registrationId: string; payload: ResultEventPayload }[]
    >`
      SELECT e."id", e."registrationId", e."payload"
      FROM "registration_result_event" e
      WHERE NOT EXISTS (
        SELECT 1 FROM "email_delivery" d
        WHERE d."dedupKey" = 'result:' || e."id"::text)
      ORDER BY e."createdAt", e."id"
      LIMIT ${limit}`;
    return rows;
  }

  /** Queues the e-mail of a result; false when it was queued before. */
  queueResult(event: ResultEvent): Promise<boolean> {
    return this.prisma.$transaction((tx) =>
      queueParticipantUpdate(tx, {
        registrationId: event.registrationId,
        reason: resultReason(event.payload),
        dedupKey: resultKey(event.id),
        result: event.payload,
      }),
    );
  }
}
