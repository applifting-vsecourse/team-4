/**
 * How a queued transactional e-mail is retried.
 *
 * "Accepted" only means the provider took the message, never that it reached
 * a mailbox. A send whose outcome is unknown (the process died or the
 * connection broke after the message was handed over) is sent again after its
 * lease runs out: a message may then arrive twice, but is never silently lost.
 */

export const MAX_ATTEMPTS = 5;
export const LEASE_MS = 5 * 60_000;
/**
 * An attempt, preparation included, is given up after this, before its lease
 * can run out: socket timeouts only bound idle time, so a slow transfer could
 * otherwise outlast the lease and let another worker start the same message.
 */
export const ATTEMPT_DEADLINE_MS = 4 * 60_000;
const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000];

/** Why a message ended as failed, shown to the organizer without detail. */
export type EmailFailureCode =
  | 'recipient_rejected'
  | 'provider_unavailable'
  | 'not_built'
  | 'not_sent'
  | 'abandoned'
  | 'unknown';

export const EMAIL_FAILURE_CODES: readonly EmailFailureCode[] = [
  'recipient_rejected',
  'provider_unavailable',
  'not_built',
  'not_sent',
  'abandoned',
  'unknown',
];

/** The message itself is wrong: sending it again cannot help. */
export class PermanentEmailError extends Error {
  constructor(
    message: string,
    readonly code: EmailFailureCode,
  ) {
    super(message);
  }
}

export type SendFailure = {
  /** Temporary failures are retried within the attempt limit. */
  retry: boolean;
  code: EmailFailureCode;
};

/** A 5xx reply is final; anything else (4xx, network, timeout) may pass. */
export const classifySendError = (error: unknown): SendFailure => {
  if (error instanceof PermanentEmailError) {
    return { retry: false, code: error.code };
  }
  const reply = (error as { responseCode?: unknown } | null)?.responseCode;
  if (typeof reply === 'number' && reply >= 500 && reply < 600) {
    return { retry: false, code: 'recipient_rejected' };
  }
  return { retry: true, code: 'provider_unavailable' };
};

/** What happens to a delivery after a failed attempt (`attempts` includes it). */
export type RetryDecision =
  { status: 'pending'; nextAttemptAt: Date } | { status: 'failed' };

export const decideRetry = (
  failure: SendFailure,
  attempts: number,
  now: Date,
): RetryDecision => {
  if (!failure.retry || attempts >= MAX_ATTEMPTS) return { status: 'failed' };
  const wait = BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length) - 1];
  return { status: 'pending', nextAttemptAt: new Date(now.getTime() + wait) };
};

/**
 * Stops waiting for an attempt after the deadline; the failure is temporary.
 * The abandoned send may still finish (the outcome is then unknown, the same
 * as after a crash), but it can no longer overlap a takeover or write a result.
 */
export const withDeadline = <T>(
  work: Promise<T>,
  ms: number = ATTEMPT_DEADLINE_MS,
): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('The send did not finish in time')),
      ms,
    );
  });
  return Promise.race([work, expired]).finally(() => clearTimeout(timer));
};
