import { Env } from '@applifting-io/nestjs-decorated-config';
import { Injectable } from '@nestjs/common';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsSemVer,
  IsUrl,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** `count/window`, e.g. `10/15m`: at most 10 requests in any 15 minutes (s, m or h). */
const RATE_LIMIT = /^[1-9]\d{0,5}\/[1-9]\d{0,4}[smh]$/;

/**
 * A config class that is populated from environment variables and enable the use of validation decorators.
 */
@Injectable()
export class Config {
  // basic info
  readonly name: string = 'akc.io backend';
  readonly description: string = 'Event management API for akc.io.';

  @IsSemVer()
  readonly version: string = '0.1.0';

  @Env<string>('CI_COMMIT_SHA', { expose: true })
  @IsOptional()
  readonly gitCommitSha?: string;

  @Env<string>('BETTER_AUTH_SECRET')
  @IsNotEmpty()
  readonly betterAuthSecret!: string;

  @Env('NODE_ENV', { expose: true })
  @IsOptional()
  readonly nodeEnv?: string;

  @Env('BACKEND_URL', {
    defaultValue: 'http://localhost:4050',
    expose: true,
    removeTrailingSlash: true,
  })
  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  readonly backendUrl!: string;

  @Env('FRONTEND_URL', {
    defaultValue: 'http://localhost:3050',
    expose: true,
    removeTrailingSlash: true,
  })
  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  readonly frontendUrl!: string;

  @Env('FRONTEND_RESET_PASSWORD_ROUTE', {
    defaultValue: 'reset-password',
    expose: true,
  })
  @IsNotEmpty()
  readonly frontendResetPasswordUrl!: string;

  @Env('PORT', { expose: true, defaultValue: 4050 })
  readonly port!: number;

  @Env('EMAIL_FROM', { expose: true })
  @IsOptional()
  readonly emailFrom?: string;

  @Env('SMTP_HOST', { expose: true })
  @IsOptional()
  readonly smtpHost?: string;

  @Env('SMTP_SECURE', { expose: true, defaultValue: true })
  @IsBoolean()
  readonly smtpSecure!: boolean;

  @Env('SMTP_PORT', { expose: true, defaultValue: 465 })
  readonly smtpPort!: number;

  @Env('SMTP_USERNAME', { expose: true })
  @IsOptional()
  readonly smtpUsername?: string;

  @Env('SMTP_PASSWORD')
  @IsOptional()
  readonly smtpPassword?: string;

  /**
   * Proxies in front of the backend whose `X-Forwarded-For` is trusted, so
   * the client's IP is read behind them (Express `trust proxy`). 0 trusts
   * none: the connection's address is the client. Behind Coolify's Traefik
   * it is 1; too high lets a client choose its own IP, too low gives every
   * client the proxy's IP and one shared limit.
   */
  @Env('TRUST_PROXY_HOPS', { expose: true, defaultValue: 0 })
  @IsInt()
  @Min(0)
  @Max(5)
  readonly trustProxyHops!: number;

  /** On by default outside development and tests (fail closed). */
  @Env('RATE_LIMIT_ENABLED', { expose: true })
  @IsOptional()
  @IsBoolean()
  readonly rateLimitEnabledSetting?: boolean;

  /** Public registrations from one IP to one event. */
  @Env('RATE_LIMIT_REGISTRATION_IP_EVENT', {
    expose: true,
    defaultValue: '10/15m',
  })
  @Matches(RATE_LIMIT)
  readonly rateLimitRegistrationIpEvent!: string;

  /** Public registrations from one IP to any events. */
  @Env('RATE_LIMIT_REGISTRATION_IP', { expose: true, defaultValue: '30/60m' })
  @Matches(RATE_LIMIT)
  readonly rateLimitRegistrationIp!: string;

  /** Public registrations to one event from all IPs together. */
  @Env('RATE_LIMIT_REGISTRATION_EVENT', {
    expose: true,
    defaultValue: '300/10m',
  })
  @Matches(RATE_LIMIT)
  readonly rateLimitRegistrationEvent!: string;

  /** Magic link requests from one IP, besides 3 per account in 15 minutes. */
  @Env('RATE_LIMIT_MAGIC_LINK_IP', { expose: true, defaultValue: '10/15m' })
  @Matches(RATE_LIMIT)
  readonly rateLimitMagicLinkIp!: string;

  /** Payments through QR payment links from one IP. */
  @Env('RATE_LIMIT_QR_PAYMENT_IP', { expose: true, defaultValue: '20/15m' })
  @Matches(RATE_LIMIT)
  readonly rateLimitQrPaymentIp!: string;

  get rateLimitEnabled(): boolean {
    return this.rateLimitEnabledSetting ?? !this.isDevelopmentLike;
  }

  /**
   * Development and tests only. Fails closed: an unset or unknown NODE_ENV
   * counts as production, so API docs stay unregistered and the mailer
   * refuses the console transport.
   */
  get isDevelopmentLike(): boolean {
    return this.nodeEnv === 'development' || this.nodeEnv === 'test';
  }
}
