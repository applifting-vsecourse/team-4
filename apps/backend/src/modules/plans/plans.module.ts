import { PrismaModule } from '@/core/prisma/prisma.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { EntitlementsController } from './controllers/entitlements.controller';
import { SubscriptionPurchasesController } from './controllers/subscription-purchases.controller';
import { FreeLimitsRepository } from './repositories/free-limits.repository';
import { SubscriptionPurchasesRepository } from './repositories/subscription-purchases.repository';
import { SubscriptionsRepository } from './repositories/subscriptions.repository';
import { EntitlementsService } from './services/entitlements.service';
import { FreeLimitsService } from './services/free-limits.service';
import { SubscriptionPurchasesService } from './services/subscription-purchases.service';

// Plans, what they allow and their purchase with a simulated payment
// (ADR-0015). Other modules import it for
// `EntitlementsService` to gate their Premium operations and for
// `FreeLimitsService` to enforce the Free limits in their writes (ADR-0016).
@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [EntitlementsController, SubscriptionPurchasesController],
  providers: [
    EntitlementsService,
    SubscriptionsRepository,
    FreeLimitsService,
    FreeLimitsRepository,
    SubscriptionPurchasesService,
    SubscriptionPurchasesRepository,
  ],
  exports: [EntitlementsService, FreeLimitsService],
})
export class PlansModule {}
