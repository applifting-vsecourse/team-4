import { INestApplication } from '@nestjs/common';

export const NO_PROXY_WARNING =
  'TRUST_PROXY_HOPS is 0: rate limits key on the connection address. ' +
  'Behind a proxy every client then shares one limit; set it to the ' +
  'number of proxies in front of the backend.';

/**
 * Reads the client's IP behind `hops` trusted proxies (Express `trust proxy`),
 * which the rate limits key on (ADR-0011). 0 is right only when clients reach
 * the backend directly; the backend cannot tell at start-up, so it warns
 * instead of refusing to start.
 */
export function trustProxies(
  app: INestApplication,
  options: { hops: number; rateLimitEnabled: boolean },
  warn: (message: string) => void = console.warn,
): void {
  app.getHttpAdapter().getInstance().set('trust proxy', options.hops);
  if (options.rateLimitEnabled && options.hops === 0) warn(NO_PROXY_WARNING);
}
