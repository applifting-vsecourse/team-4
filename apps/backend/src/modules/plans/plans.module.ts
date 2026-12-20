import { PrismaModule } from '@/core/prisma/prisma.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { EntitlementsController } from './controllers/entitlements.controller';
import { SubscriptionsRepository } from './repositories/subscriptions.repository';
import { EntitlementsService } from './services/entitlements.service';

// Plans and what they allow (ADR-0015). Other modules import it for
// `EntitlementsService` to gate their Premium operations.
@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [EntitlementsController],
  providers: [EntitlementsService, SubscriptionsRepository],
  exports: [EntitlementsService],
})
export class PlansModule {}
