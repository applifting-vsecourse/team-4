import { EmailDeliveriesRepository } from '@/modules/registrations/repositories/email-deliveries.repository';
import { ParticipantUpdateService } from '@/modules/registrations/services/participant-update.service';
import { RegistrationConfirmationService } from '@/modules/registrations/services/registration-confirmation.service';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

/** How often unsent e-mails are looked for; `0` turns the scan off (tests). */
const intervalMs = (): number =>
  Number(process.env.EMAIL_RECOVERY_INTERVAL_MS ?? 30_000);

const BATCH = 50;

/**
 * Sends the e-mails nobody is sending: queued before a restart, waiting for
 * their next attempt, or abandoned by a backend that died mid-send. Every
 * backend may run it; the claim in the repository gives each message to one.
 */
@Injectable()
export class EmailRecoveryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailRecoveryService.name);
  private timer: NodeJS.Timeout | undefined;
  private scanning: { scope?: string; done: Promise<number> } | undefined;

  constructor(
    private readonly deliveries: EmailDeliveriesRepository,
    private readonly confirmations: RegistrationConfirmationService,
    private readonly updates: ParticipantUpdateService,
  ) {}

  onModuleInit(): void {
    const every = intervalMs();
    if (every <= 0) return;
    // The first round runs at start, so a restart does not wait a full period.
    setImmediate(() => void this.scan());
    this.timer = setInterval(() => void this.scan(), every);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.scanning?.done;
    await this.confirmations.settle();
    await this.updates.settle();
  }

  /**
   * One round, never two at once in this process. Resolves to the messages
   * tried. `registrationId` limits it to one registration (tests share a database).
   */
  scan(registrationId?: string): Promise<number> {
    const running = this.scanning;
    // A round for the same scope is joined; another scope waits for it first.
    if (running && running.scope === registrationId) return running.done;
    const done = (running?.done.catch(() => 0) ?? Promise.resolve(0))
      .then(() => this.run(registrationId))
      .finally(() => {
        if (this.scanning?.done === done) this.scanning = undefined;
      });
    this.scanning = { scope: registrationId, done };
    return done;
  }

  private async run(registrationId?: string): Promise<number> {
    let tried = 0;
    try {
      await this.deliveries.failAbandoned(new Date());
      const confirmations = await this.deliveries.findDueIds(new Date(), {
        type: 'registration_confirmation',
        registrationId,
        limit: BATCH,
      });
      for (const id of confirmations) {
        await this.confirmations.process(id);
        tried += 1;
      }
      const updates = await this.deliveries.findDueIds(new Date(), {
        type: 'participant_update',
        registrationId,
        limit: BATCH,
      });
      for (const id of updates) {
        await this.updates.process(id);
        tried += 1;
      }
    } catch (error) {
      this.logger.error(`Recovering unsent e-mails failed: ${String(error)}`);
    }
    return tried;
  }
}
