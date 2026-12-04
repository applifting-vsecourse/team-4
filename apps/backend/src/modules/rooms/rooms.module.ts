import { PrismaModule } from '@/core/prisma/prisma.module';
import { AccommodationModule } from '@/modules/accommodation/accommodation.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { RoomsController } from './controllers/rooms.controller';
import { RoomsRepository } from './repositories/rooms.repository';
import { RoomsService } from './services/rooms.service';

@Module({
  imports: [AuthModule, PrismaModule, AccommodationModule],
  controllers: [RoomsController],
  providers: [RoomsService, RoomsRepository],
})
export class RoomsModule {}
