import {
  ATTEMPT_DEADLINE_MS,
  classifySendError,
  LEASE_MS,
  withDeadline,
} from '@/core/email/delivery-policy';

describe('withDeadline', () => {
  it('gives up before the lease can run out', () => {
    expect(ATTEMPT_DEADLINE_MS).toBeLessThan(LEASE_MS);
  });

  it('returns the result of work that finishes in time', async () => {
    await expect(withDeadline(Promise.resolve('ok'), 50)).resolves.toBe('ok');
  });

  it('stops waiting for work that takes too long, as a temporary failure', async () => {
    const never = new Promise<string>(() => undefined);
    const failure = await withDeadline(never, 10).catch((e: unknown) => e);

    expect(classifySendError(failure)).toEqual({
      retry: true,
      code: 'provider_unavailable',
    });
  });
});
