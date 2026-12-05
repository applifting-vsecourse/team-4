import { RateLimitedException } from '@/core/rate-limit/rate-limit';
import {
  ArgumentsHost,
  Catch,
  createParamDecorator,
  ExceptionFilter,
  ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** A refused request also says in `Retry-After` when to try again. */
@Catch(RateLimitedException)
export class RateLimitedFilter implements ExceptionFilter {
  catch(exception: RateLimitedException, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(exception.getStatus())
      .set('Retry-After', String(exception.retryAfterSeconds))
      .json(exception.getResponse());
  }
}

/**
 * The client's IP as Express reads it: behind `TRUST_PROXY_HOPS` trusted
 * proxies, from `X-Forwarded-For`; otherwise the connection's address.
 */
export const ClientIp = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<Request>();
    return request.ip ?? request.socket.remoteAddress ?? 'unknown';
  },
);
