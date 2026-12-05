import { HttpException, HttpStatus } from '@nestjs/common';

// Limits of public requests (#559): at most `limit` accepted requests in any
// `windowMs`, counted in the database so every instance shares them.

export type RateLimit = { limit: number; windowMs: number };

const UNIT_MS = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000 } as const;

/** Old hits are kept this long, so no window may be longer. */
export const MAX_WINDOW_MS = 24 * UNIT_MS.h;

/** `10/15m` → 10 requests in any 15 minutes; units s, m and h. */
export const parseRateLimit = (text: string): RateLimit => {
  const match = /^([1-9]\d{0,5})\/([1-9]\d{0,4})([smh])$/.exec(text.trim());
  if (!match)
    throw new Error(`Invalid rate limit "${text}", expected e.g. 10/15m`);
  const [, limit, amount, unit] = match;
  const windowMs = Number(amount) * UNIT_MS[unit as keyof typeof UNIT_MS];
  if (windowMs > MAX_WINDOW_MS) {
    throw new Error(`Rate limit window "${text}" is longer than 24 hours`);
  }
  return { limit: Number(limit), windowMs };
};

/** The window's hits so far: is there room for one more, and when is there? */
export const checkWindow = (
  limit: RateLimit,
  hits: Date[],
  now: Date,
): { isAllowed: true } | { isAllowed: false; retryAfterSeconds: number } => {
  const since = now.getTime() - limit.windowMs;
  const inWindow = hits
    .map((hit) => hit.getTime())
    .filter((hit) => hit > since)
    .sort((a, b) => a - b);
  if (inWindow.length < limit.limit) return { isAllowed: true };
  // The oldest hit that keeps the window full has to age out.
  const freeingHit = inWindow[inWindow.length - limit.limit]!;
  return {
    isAllowed: false,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((freeingHit + limit.windowMs - now.getTime()) / 1000),
    ),
  };
};

/** Says nothing about accounts or registrations, only when to try again. */
export const TOO_MANY_REQUESTS_MESSAGE =
  'Příliš mnoho požadavků. Zkuste to prosím později.';

export class RateLimitedException extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    super(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        code: 'too_many_requests',
        message: TOO_MANY_REQUESTS_MESSAGE,
        retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
