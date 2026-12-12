import { LEASE_MS, PREPARE_DEADLINE_MS } from '@/core/email/delivery-policy';
import { EmailDeliveriesRepository } from '@/modules/registrations/repositories/email-deliveries.repository';

/** Thrown at the mailer call of an attempt that was given up or lost its lease. */
export class AttemptExpiredError extends Error {
  constructor() {
    super('The attempt expired before the message was handed to the mailer');
  }
}

/** Hands the message to the mailer, unless the attempt has expired. */
export type MailerGate = <T>(call: () => Promise<T>) => Promise<T>;

/** The deadline for preparing a message; an environment variable lets tests shorten it. */
const prepareDeadlineMs = (): number =>
  Number(process.env.EMAIL_PREPARE_DEADLINE_MS ?? PREPARE_DEADLINE_MS);

/**
 * Runs one claimed attempt so that it can never overlap another attempt.
 *
 * - While it runs, its lease is renewed, so a takeover only follows a sender
 *   that died, never one that is still working.
 * - Preparation (everything before the mailer call) has a deadline. A
 *   promise race cannot stop work, so the mailer call itself goes through the
 *   `send` gate, which refuses once the attempt expired or lost its lease:
 *   a late preparation can no longer send.
 * - The gate also checks, atomically with renewing the lease, that this is
 *   still the attempt that owns the delivery.
 * - Once the mailer call has started it is awaited, not abandoned.
 */
export async function runLeased(
  deliveries: EmailDeliveriesRepository,
  deliveryId: string,
  attempt: number,
  work: (send: MailerGate) => Promise<void>,
): Promise<void> {
  let expired = false;
  let sending = false;
  let deadline: NodeJS.Timeout | undefined;

  const heartbeat = setInterval(() => {
    deliveries
      .extendLease(deliveryId, attempt, new Date())
      .then((kept) => {
        if (!kept) expired = true;
      })
      .catch(() => undefined);
  }, LEASE_MS / 3);

  const send: MailerGate = async (call) => {
    if (expired) throw new AttemptExpiredError();
    sending = true;
    clearTimeout(deadline);
    // Ownership is checked at the last moment, in the same statement that
    // renews the lease: an attempt that lost its lease while it was loading or
    // preparing (before the renewal timer could help) never reaches the mailer.
    if (!(await deliveries.extendLease(deliveryId, attempt, new Date()))) {
      expired = true;
      throw new AttemptExpiredError();
    }
    return call();
  };

  const tooSlow = new Promise<never>((_, reject) => {
    deadline = setTimeout(() => {
      if (sending) return;
      expired = true;
      reject(new Error('Preparing the message took too long'));
    }, prepareDeadlineMs());
  });
  tooSlow.catch(() => undefined);

  const done = work(send);
  // The outcome of an attempt that was given up is not an error of the caller.
  done.catch(() => undefined);
  try {
    await Promise.race([done, tooSlow]);
  } finally {
    clearInterval(heartbeat);
    clearTimeout(deadline);
  }
}
