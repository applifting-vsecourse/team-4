import { createHmac } from 'node:crypto';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  checkWindow,
  MAX_WINDOW_MS,
  parseRateLimit,
  RateLimit,
  RateLimitedException,
} from '@/core/rate-limit/rate-limit';
import { Config } from '@/shared/config/config.service';
import { Injectable } from '@nestjs/common';

type Check = { name: string; subject: string; limit: RateLimit };

/** Old hits are deleted at most this often per instance. */
const CLEANUP_EVERY_MS = 60 * 1000;

/**
 * Limits of the public requests (#559), each at most N accepted requests in
 * any window, shared by every instance through the database. All limits of a
 * request are checked together under a transaction-scoped lock of each key:
 * if any is full, the request is refused with 429 and counts towards none,
 * so a refused client can't use up the event's limit for everyone else.
 * Keys hold an HMAC of the IP, never the IP itself. Off in development and
 * tests unless `RATE_LIMIT_ENABLED` says otherwise.
 */
@Injectable()
export class RateLimiter {
  private lastCleanup = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: Config,
  ) {}

  private get isEnabled(): boolean {
    // A test's stand-in config without the settings leaves limits off.
    return this.config.rateLimitEnabled === true;
  }

  private limit(setting: string): RateLimit {
    return parseRateLimit(setting);
  }

  /** A public registration (F06-1) from the IP to the event. */
  async registration(
    clientIp: string,
    publicId: string,
    now = new Date(),
  ): Promise<void> {
    if (!this.isEnabled) return;
    await this.consume(
      [
        {
          name: 'registration-ip-event',
          subject: `${clientIp}\n${publicId}`,
          limit: this.limit(this.config.rateLimitRegistrationIpEvent),
        },
        {
          name: 'registration-ip',
          subject: clientIp,
          limit: this.limit(this.config.rateLimitRegistrationIp),
        },
        {
          name: 'registration-event',
          subject: publicId,
          limit: this.limit(this.config.rateLimitRegistrationEvent),
        },
      ],
      now,
    );
  }

  /** A magic link request from the IP; the per-account limit stays as it is. */
  async magicLink(clientIp: string, now = new Date()): Promise<void> {
    if (!this.isEnabled) return;
    await this.consume(
      [
        {
          name: 'magic-link-ip',
          subject: clientIp,
          limit: this.limit(this.config.rateLimitMagicLinkIp),
        },
      ],
      now,
    );
  }

  /** A payment through a QR payment link from the IP. */
  async qrPayment(clientIp: string, now = new Date()): Promise<void> {
    if (!this.isEnabled) return;
    await this.consume(
      [
        {
          name: 'qr-payment-ip',
          subject: clientIp,
          limit: this.limit(this.config.rateLimitQrPaymentIp),
        },
      ],
      now,
    );
  }

  private keyOf(check: Check): string {
    const digest = createHmac('sha256', this.config.betterAuthSecret ?? '')
      .update(check.subject)
      .digest('base64url');
    return `${check.name}:${digest}`;
  }

  private async consume(checks: Check[], now: Date): Promise<void> {
    const keyed = checks
      .map((check) => ({ ...check, key: this.keyOf(check) }))
      // One lock order for every request, so two never wait on each other.
      .sort((a, b) => (a.key < b.key ? -1 : 1));
    const retryAfterSeconds = await this.prisma.$transaction(async (tx) => {
      for (const { key } of keyed) {
        await tx.$queryRaw`
          SELECT 1 AS "locked" FROM (
            SELECT pg_advisory_xact_lock(hashtext('rate_limit'), hashtext(${key}))
          ) AS "limit"`;
      }
      let wait = 0;
      for (const check of keyed) {
        const hits = await tx.rateLimitHit.findMany({
          where: {
            key: check.key,
            at: { gt: new Date(now.getTime() - check.limit.windowMs) },
          },
          select: { at: true },
        });
        const result = checkWindow(
          check.limit,
          hits.map((hit) => hit.at),
          now,
        );
        if (!result.isAllowed) {
          wait = Math.max(wait, result.retryAfterSeconds);
        }
      }
      if (wait > 0) return wait;
      await tx.rateLimitHit.createMany({
        data: keyed.map(({ key }) => ({ key, at: now })),
      });
      return 0;
    });
    await this.cleanUp(now);
    if (retryAfterSeconds > 0)
      throw new RateLimitedException(retryAfterSeconds);
  }

  /** Deletes hits no window counts any more. */
  private async cleanUp(now: Date): Promise<void> {
    if (now.getTime() - this.lastCleanup < CLEANUP_EVERY_MS) return;
    this.lastCleanup = now.getTime();
    await this.prisma.rateLimitHit.deleteMany({
      where: { at: { lt: new Date(now.getTime() - MAX_WINDOW_MS) } },
    });
  }
}
