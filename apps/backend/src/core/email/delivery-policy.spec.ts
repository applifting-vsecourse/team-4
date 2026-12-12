import {
  classifySendError,
  decideRetry,
  LEASE_MS,
  MAX_ATTEMPTS,
  PermanentEmailError,
  PREPARE_DEADLINE_MS,
} from '@/core/email/delivery-policy';

describe('delivery policy', () => {
  it('gives up preparing well before the lease can run out', () => {
    expect(PREPARE_DEADLINE_MS).toBeLessThan(LEASE_MS);
  });

  it('treats a 5xx reply and a message that cannot be built as final', () => {
    expect(classifySendError({ responseCode: 550 }).retry).toBe(false);
    expect(
      classifySendError(new PermanentEmailError('no', 'not_built')).retry,
    ).toBe(false);
  });

  it('retries a 4xx reply and anything unknown', () => {
    expect(classifySendError({ responseCode: 451 }).retry).toBe(true);
    expect(classifySendError(new Error('socket hang up')).retry).toBe(true);
  });

  it('stops retrying at the attempt limit', () => {
    const failure = classifySendError(new Error('down'));
    const now = new Date();

    expect(decideRetry(failure, MAX_ATTEMPTS - 1, now).status).toBe('pending');
    expect(decideRetry(failure, MAX_ATTEMPTS, now).status).toBe('failed');
  });
});
