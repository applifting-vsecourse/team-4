import { NO_PROXY_WARNING, trustProxies } from '@/core/rate-limit/trust-proxy';
import { Controller, Get, INestApplication, Req } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';

@Controller()
class IpController {
  @Get('ip')
  ip(@Req() request: Request): { ip: string | undefined } {
    return { ip: request.ip };
  }
}

const started: INestApplication[] = [];

afterEach(async () => {
  await Promise.all(started.splice(0).map((app) => app.close()));
});

/** An app wired as at start-up; the IP Express gives for a forwarded request. */
const ipBehind = async (
  hops: number,
  forwardedFor: string,
): Promise<string> => {
  const moduleRef = await Test.createTestingModule({
    controllers: [IpController],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  trustProxies(app, { hops, rateLimitEnabled: true }, () => undefined);
  await app.listen(0);
  started.push(app);
  const response = await fetch(`${await app.getUrl()}/ip`, {
    headers: { 'x-forwarded-for': forwardedFor },
  });
  return ((await response.json()) as { ip: string }).ip;
};

describe('trustProxies', () => {
  it('reads each client behind one proxy, so clients have their own limits', async () => {
    expect(await ipBehind(1, '203.0.113.7')).toBe('203.0.113.7');
    expect(await ipBehind(1, '203.0.113.8')).toBe('203.0.113.8');
  });

  it('trusts only the last proxy, so a client cannot choose its own IP', async () => {
    expect(await ipBehind(1, '198.51.100.1, 203.0.113.7')).toBe('203.0.113.7');
  });

  it('ignores the header without a trusted proxy', async () => {
    expect(await ipBehind(0, '203.0.113.7')).not.toBe('203.0.113.7');
  });

  it('warns only when the limits are on without a trusted proxy', () => {
    const express = { set: jest.fn() };
    const adapter = { getInstance: (): typeof express => express };
    const app = {
      getHttpAdapter: (): typeof adapter => adapter,
    } as unknown as INestApplication;
    const warn = jest.fn();
    trustProxies(app, { hops: 0, rateLimitEnabled: true }, warn);
    expect(warn).toHaveBeenCalledWith(NO_PROXY_WARNING);
    warn.mockClear();
    trustProxies(app, { hops: 0, rateLimitEnabled: false }, warn);
    trustProxies(app, { hops: 1, rateLimitEnabled: true }, warn);
    expect(warn).not.toHaveBeenCalled();
  });
});
