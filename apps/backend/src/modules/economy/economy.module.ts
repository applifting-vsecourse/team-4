import { PrismaModule } from '@/core/prisma/prisma.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { EconomyController } from './controllers/economy.controller';
import { EconomyRepository } from './repositories/economy.repository';
import { EconomyService } from './services/economy.service';

// Správa akce → Ekonomika: the event's income against the expenses paid (S6-01), a Premium part.
@Module({
  imports: [AuthModule, PrismaModule, PlansModule],
  controllers: [EconomyController],
  providers: [EconomyService, EconomyRepository],
})
export class EconomyModule {}
