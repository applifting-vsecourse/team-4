import { PrismaModule } from '@/core/prisma/prisma.module';
import { RateLimiter } from '@/core/rate-limit/rate-limiter.service';
import { Module } from '@nestjs/common';

@Module({
  imports: [PrismaModule],
  providers: [RateLimiter],
  exports: [RateLimiter],
})
export class RateLimitModule {}
