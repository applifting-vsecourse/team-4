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
 * An attempt that has not handed the message to the mailer after this is given
 * up, and the mailer is never called for it afterwards. Once the mailer call
 * has started it is not abandoned: the lease is renewed while it runs.
 */
export const PREPARE_DEADLINE_MS = 2 * 60_000;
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
