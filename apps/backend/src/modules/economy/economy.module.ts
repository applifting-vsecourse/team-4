import { PrismaModule } from '@/core/prisma/prisma.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { EconomyController } from './controllers/economy.controller';
import { EconomyRepository } from './repositories/economy.repository';
import { EconomyService } from './services/economy.service';

// Správa akce → Ekonomika: the event's income against the expenses paid (S6-01).
@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [EconomyController],
  providers: [EconomyService, EconomyRepository],
})
export class EconomyModule {}
