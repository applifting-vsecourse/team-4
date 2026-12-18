import { brandLogo } from '@/core/email/brand-logo';
import {
  classifySendError,
  PermanentEmailError,
} from '@/core/email/delivery-policy';
import { EmailService } from '@/core/email/interfaces/email-service.interface';
import { renderEmail } from '@/core/email/render';
import {
  confirmationSubject,
  RegistrationConfirmation,
} from '@/core/email/templates/registration-confirmation';
import { ParticipantAccessService } from '@/modules/participant-access/services/participant-access.service';
import { EmailDeliveriesRepository } from '@/modules/registrations/repositories/email-deliveries.repository';
import { RegistrationsRepository } from '@/modules/registrations/repositories/registrations.repository';
import { runLeased } from '@/modules/registrations/services/leased-attempt';
import { Config } from '@/shared/config/config.service';
import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

/**
 * Sends the confirmation of a newly saved registration (S2-15). It reads what
 * was stored, so the message never reflects a later capacity or event change,
 * and it can never undo or delay the registration: every failure ends in the
 * `email_delivery` row. "Accepted" means the provider took the message, not
 * that it reached a mailbox (data-model.md §3.11). A temporary failure is
 * retried (see `delivery-policy`).
 */
@Injectable()
export class RegistrationConfirmationService implements OnModuleDestroy {
  private readonly logger = new Logger(RegistrationConfirmationService.name);
  private readonly sending = new Set<Promise<void>>();

  constructor(
    private readonly repository: RegistrationsRepository,
    private readonly deliveries: EmailDeliveriesRepository,
    private readonly access: ParticipantAccessService,
    private readonly config: Config,
    @Inject('EmailService') private readonly email: EmailService,
  ) {}

  /** Starts the send and returns at once; the response does not wait for it. */
  dispatch(registrationId: string): void {
    const sending = this.sendDue(registrationId)
      .catch((error: unknown) =>
        this.logger.error(
          `Confirmation of registration ${registrationId} was not sent: ${String(error)}`,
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

  private async sendDue(registrationId: string): Promise<void> {
    const ids = await this.deliveries.findDueIds(new Date(), {
      type: 'registration_confirmation',
      registrationId,
      limit: 5,
    });
    for (const id of ids) await this.process(id);
  }

  /**
   * Sends one confirmation that is due, or abandoned by a sender that died;
   * of several callers only the one that wins the claim sends.
   */
  async process(deliveryId: string): Promise<void> {
    const attempt = await this.deliveries.claim(deliveryId, new Date());
    if (attempt === null) return;
    const secrets: string[] = [];
    let messageId: string | null = null;
    try {
      await runLeased(
        this.deliveries,
        deliveryId,
        attempt,
        async (send): Promise<void> => {
          const pending = await this.repository.findConfirmation(deliveryId);
          if (!pending) {
            throw new PermanentEmailError(
              'The delivery has no registration to confirm',
              'not_built',
            );
          }
          const { result } = pending;

          const url = await this.access.issueConfirmationLink(
            pending.accountId,
          );
          secrets.push(url, new URL(url).searchParams.get('token') ?? '');
          // The same payment page as the update e-mails; only a debt has one.
          const token = result.paymentLinkToken;
          const payUrl = token
            ? `${this.config.frontendUrl}/platba/${token}`
            : null;
          if (token) secrets.push(token);
          const html = await renderEmail(RegistrationConfirmation, {
            eventName: result.event.name,
            // A change before the mail went out may have released a term.
            terms: result.terms.flatMap((term) =>
              term.status === 'cancelled'
                ? []
                : [{ ...term, status: term.status }],
            ),
            selectedPriceMinor: result.selectedPriceMinor,
            payment: result.paymentInstructions,
            url,
            payUrl,
          });
          const sent = await send(() =>
            this.email.sendEmail(
              result.email,
              confirmationSubject(result.event.name),
              html,
              [brandLogo],
            ),
          );
          if (!sent.sent) {
            throw new PermanentEmailError(
              'E-mail was not handed to the provider',
              'not_sent',
            );
          }
          messageId = sent.messageId;
        },
      );
    } catch (error) {
      const reason = this.sanitize(error, secrets);
      this.logger.error(
        `Confirmation e-mail ${deliveryId} failed (attempt ${attempt}): ${reason}`,
      );
      await this.deliveries
        .fail(deliveryId, attempt, classifySendError(error), reason, new Date())
        .catch(() => undefined);
      return;
    }
    // The provider took the message: a failure to record it is only logged;
    // the lease then runs out and the message is sent again, the documented
    // cost of an unknown outcome.
    await this.deliveries
      .accept(deliveryId, attempt, messageId)
      .catch((error: unknown) =>
        this.logger.error(
          `Confirmation e-mail ${deliveryId} was sent but not recorded: ${String(error)}`,
        ),
      );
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
