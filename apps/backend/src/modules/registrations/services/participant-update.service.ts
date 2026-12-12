import { brandLogo } from '@/core/email/brand-logo';
import {
  classifySendError,
  PermanentEmailError,
} from '@/core/email/delivery-policy';
import { EmailService } from '@/core/email/interfaces/email-service.interface';
import { paymentQrImage } from '@/core/email/qr-code';
import { renderEmail } from '@/core/email/render';
import {
  ParticipantUpdate,
  participantUpdateSubject,
} from '@/core/email/templates/participant-update';
import { ParticipantAccessService } from '@/modules/participant-access/services/participant-access.service';
import { EmailDeliveriesRepository } from '@/modules/registrations/repositories/email-deliveries.repository';
import {
  ClaimedUpdate,
  ParticipantUpdatesRepository,
} from '@/modules/registrations/repositories/participant-updates.repository';
import { runLeased } from '@/modules/registrations/services/leased-attempt';
import { Config } from '@/shared/config/config.service';
import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

/**
 * Sends the e-mails queued by saved events (F45-1). The message was written in
 * the event's transaction, so nothing here recomputes the registration, and a
 * failure can never undo the event: it ends in the `email_delivery` row.
 * "Accepted" means the provider took the message, not that it was delivered.
 * A temporary failure is retried with growing delays up to the attempt limit
 * (see `delivery-policy`).
 */
const BATCH = 50;

@Injectable()
export class ParticipantUpdateService implements OnModuleDestroy {
  private readonly logger = new Logger(ParticipantUpdateService.name);
  private readonly sending = new Set<Promise<void>>();

  constructor(
    private readonly repository: ParticipantUpdatesRepository,
    private readonly deliveries: EmailDeliveriesRepository,
    private readonly access: ParticipantAccessService,
    private readonly config: Config,
    @Inject('EmailService') private readonly email: EmailService,
  ) {}

  /** Starts the sends of a registration's queued updates; does not wait. */
  dispatch(registrationId: string): void {
    const sending = this.sendQueued(registrationId)
      .catch((error: unknown) =>
        this.logger.error(
          `Queued updates of registration ${registrationId} were not sent: ${this.sanitize(error, [])}`,
        ),
      )
      .finally(() => this.sending.delete(sending));
    this.sending.add(sending);
  }

  /** Resolves when sends started so far have been handed over or failed. */
  async settle(): Promise<void> {
    await Promise.all([...this.sending]);
  }

  /** Shutdown waits for sends in flight, so none uses the database after it closes. */
  async onModuleDestroy(): Promise<void> {
    await this.settle();
  }

  /**
   * Sends one delivery that is due, or abandoned by a sender that died. Of
   * several callers (this request, the recovery scan, another backend) only
   * the one that wins the claim sends.
   */
  async process(deliveryId: string): Promise<void> {
    const attempt = await this.deliveries.claim(deliveryId, new Date());
    if (attempt === null) return;
    const claimed = await this.repository.load(deliveryId);
    if (!claimed) {
      await this.settleFailure(
        deliveryId,
        attempt,
        new PermanentEmailError(
          'The delivery has no update to send',
          'not_built',
        ),
        [],
      );
      return;
    }
    await this.send(claimed, attempt);
  }

  private async sendQueued(registrationId: string): Promise<void> {
    const ids = await this.deliveries.findDueIds(new Date(), {
      type: 'participant_update',
      registrationId,
      limit: BATCH,
    });
    for (const id of ids) await this.process(id);
  }

  private async send(claimed: ClaimedUpdate, attempt: number): Promise<void> {
    const { update } = claimed;
    const secrets: string[] = [];
    let delivered: string | null | undefined;
    try {
      await runLeased(
        this.deliveries,
        claimed.deliveryId,
        attempt,
        async (send): Promise<void> => {
          // A delivery without them cannot be sent as the message promises.
          if (!claimed.paymentToken || !claimed.registrationId) {
            throw new PermanentEmailError(
              'The delivery has no registration to link to',
              'not_built',
            );
          }
          // The registration the message is about, through sign-in when needed (F10-1).
          let url = `${this.config.frontendUrl}/my-registrations/${claimed.registrationId}`;
          if (update.hasMagicLink) {
            if (!claimed.accountId) {
              throw new PermanentEmailError(
                'The delivery has no account to sign in',
                'not_built',
              );
            }
            url = await this.access.issueConfirmationLink(
              claimed.accountId,
              new Date(),
              claimed.registrationId,
            );
            secrets.push(url, new URL(url).searchParams.get('token') ?? '');
          }
          const payUrl = `${this.config.frontendUrl}/platba/${claimed.paymentToken}`;
          secrets.push(claimed.paymentToken);
          // Only a debt asks for payment, and a waiting request shows no payments.
          const images = [brandLogo];
          if (
            update.reason !== 'requestReceived' &&
            update.payment.balanceMinor > 0 &&
            update.payment.bank
          ) {
            images.push(await paymentQrImage(payUrl));
          }
          const html = await renderEmail(ParticipantUpdate, {
            update,
            url,
            payUrl,
          });
          const sent = await send(() =>
            this.email.sendEmail(
              claimed.recipient,
              participantUpdateSubject(update.reason, update.eventName),
              html,
              images,
            ),
          );
          if (!sent.sent) {
            throw new PermanentEmailError(
              'E-mail was not handed to the provider',
              'not_sent',
            );
          }
          delivered = sent.messageId;
        },
      );
    } catch (error) {
      await this.settleFailure(claimed.deliveryId, attempt, error, secrets);
      return;
    }
    // The provider took the message: a failure to record it is not a failed
    // send, so it is only logged; the lease then runs out and the message is
    // sent again, the documented cost of an unknown outcome.
    await this.deliveries
      .accept(claimed.deliveryId, attempt, delivered ?? null)
      .catch((error: unknown) =>
        this.logger.error(
          `Update e-mail ${claimed.deliveryId} was sent but not recorded: ${String(error)}`,
        ),
      );
  }

  private async settleFailure(
    deliveryId: string,
    attempt: number,
    error: unknown,
    secrets: string[],
  ): Promise<void> {
    const reason = this.sanitize(error, secrets);
    this.logger.error(
      `Update e-mail ${deliveryId} failed (attempt ${attempt}): ${reason}`,
    );
    await this.deliveries
      .fail(deliveryId, attempt, classifySendError(error), reason, new Date())
      .catch(() => undefined);
  }

  /** Never keeps a link or token, which may sit in a provider error. */
  private sanitize(error: unknown, secrets: string[]): string {
    const message = (error as { message?: unknown } | null)?.message;
    let reason = typeof message === 'string' ? message : 'unknown error';
    for (const secret of secrets.filter(Boolean)) {
      reason = reason.split(secret).join('[redacted]');
    }
    return reason.slice(0, 1000);
  }
}
