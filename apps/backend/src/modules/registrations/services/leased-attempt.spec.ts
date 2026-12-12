import { EmailDeliveriesRepository } from '@/modules/registrations/repositories/email-deliveries.repository';
import {
  AttemptExpiredError,
  runLeased,
} from '@/modules/registrations/services/leased-attempt';

const repository = (kept = true) => {
  const extendLease = jest.fn().mockResolvedValue(kept);
  return {
    extendLease,
    repo: { extendLease } as unknown as EmailDeliveriesRepository,
  };
};

const deferred = () => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
};

beforeEach(() => {
  process.env.EMAIL_PREPARE_DEADLINE_MS = '20';
});
afterEach(() => {
  delete process.env.EMAIL_PREPARE_DEADLINE_MS;
});

describe('runLeased', () => {
  it('gives up a slow preparation, and the mailer is never called for it later', async () => {
    const { repo } = repository();
    const preparing = deferred();
    const mailer = jest.fn().mockResolvedValue('sent');
    let lateOutcome: unknown;

    await expect(
      runLeased(repo, 'd1', 1, async (send) => {
        await preparing.promise;
        try {
          await send(mailer);
        } catch (error) {
          lateOutcome = error;
        }
      }),
    ).rejects.toThrow('took too long');

    preparing.release();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(mailer).not.toHaveBeenCalled();
    expect(lateOutcome).toBeInstanceOf(AttemptExpiredError);
  });

  it('waits for a mailer call that has started, however long the deadline was', async () => {
    const { repo } = repository();
    const mailer = jest.fn(
      () => new Promise<string>((resolve) => setTimeout(resolve, 60, 'sent')),
    );
    let result: string | undefined;

    await runLeased(repo, 'd1', 1, async (send) => {
      result = await send(mailer);
    });

    expect(result).toBe('sent');
  });

  it('refuses the mailer once the lease was lost', async () => {
    // The deadline is long here: only the heartbeat is under test.
    process.env.EMAIL_PREPARE_DEADLINE_MS = '600000';
    jest.useFakeTimers();
    const { repo, extendLease } = repository(false);
    const mailer = jest.fn().mockResolvedValue('sent');
    const gate = deferred();
    let outcome: unknown;

    const running = runLeased(repo, 'd1', 1, async (send) => {
      await gate.promise;
      outcome = await send(mailer).catch((error: unknown) => error);
    });
    await jest.advanceTimersByTimeAsync(2 * 60_000);
    expect(extendLease).toHaveBeenCalled();
    gate.release();
    await running;
    jest.useRealTimers();

    expect(mailer).not.toHaveBeenCalled();
    expect(outcome).toBeInstanceOf(AttemptExpiredError);
  });
});
