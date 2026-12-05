import { checkWindow, parseRateLimit } from '@/core/rate-limit/rate-limit';

describe('parseRateLimit', () => {
  it.each([
    ['10/15m', { limit: 10, windowMs: 15 * 60_000 }],
    ['2/1s', { limit: 2, windowMs: 1000 }],
    ['300/24h', { limit: 300, windowMs: 24 * 3_600_000 }],
  ])('reads %s', (text, limit) => {
    expect(parseRateLimit(text)).toEqual(limit);
  });

  it.each(['10', '0/15m', '10/0m', '10/15d', '10/25h', '-1/1m'])(
    'refuses %s',
    (text) => {
      expect(() => parseRateLimit(text)).toThrow();
    },
  );
});

describe('checkWindow', () => {
  const limit = { limit: 3, windowMs: 60_000 };
  const now = new Date('2027-01-01T12:00:00.000Z');
  const ago = (ms: number): Date => new Date(now.getTime() - ms);

  it('allows up to the limit in the window', () => {
    expect(checkWindow(limit, [ago(1000), ago(2000)], now)).toEqual({
      isAllowed: true,
    });
  });

  it('ignores hits that left the window', () => {
    expect(
      checkWindow(limit, [ago(60_000), ago(70_000), ago(1000)], now),
    ).toEqual({ isAllowed: true });
  });

  it('refuses a full window until its oldest hit ages out', () => {
    expect(
      checkWindow(limit, [ago(1000), ago(50_000), ago(20_000)], now),
    ).toEqual({ isAllowed: false, retryAfterSeconds: 10 });
  });

  it('waits at least a second', () => {
    expect(checkWindow(limit, [ago(59_999), ago(1), ago(2)], now)).toEqual({
      isAllowed: false,
      retryAfterSeconds: 1,
    });
  });
});
