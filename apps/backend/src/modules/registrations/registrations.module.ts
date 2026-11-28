import { PrismaModule } from '@/core/prisma/prisma.module';
import { ParticipantAccessModule } from '@/modules/participant-access/participant-access.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { EventOverviewController } from './controllers/event-overview.controller';
import { EventPaymentsController } from './controllers/event-payments.controller';
import { EventRegistrationsController } from './controllers/event-registrations.controller';
import { EventRoommateWishesController } from './controllers/event-roommate-wishes.controller';
import { ParticipantRegistrationsController } from './controllers/participant-registrations.controller';
import { ParticipantRoommateWishesController } from './controllers/participant-roommate-wishes.controller';
import { PaymentsController } from './controllers/payments.controller';
import { PublicRegistrationsController } from './controllers/public-registrations.controller';
import { QrPaymentsController } from './controllers/qr-payments.controller';
import { RegistrationChangesController } from './controllers/registration-changes.controller';
import { RegistrationQuestionsController } from './controllers/registration-questions.controller';
import { EventOverviewRepository } from './repositories/event-overview.repository';
import { EventRegistrationsRepository } from './repositories/event-registrations.repository';
import { ParticipantRegistrationsRepository } from './repositories/participant-registrations.repository';
import { ParticipantUpdatesRepository } from './repositories/participant-updates.repository';
import { PaymentsRepository } from './repositories/payments.repository';
import { QrPaymentsRepository } from './repositories/qr-payments.repository';
import { RegistrationChangesRepository } from './repositories/registration-changes.repository';
import { RegistrationQuestionsRepository } from './repositories/registration-questions.repository';
import { RegistrationsRepository } from './repositories/registrations.repository';
import { RoommateWishesRepository } from './repositories/roommate-wishes.repository';
import { EventOverviewService } from './services/event-overview.service';
import { EventPaymentsService } from './services/event-payments.service';
import { EventRegistrationsService } from './services/event-registrations.service';
import { ParticipantRegistrationsService } from './services/participant-registrations.service';
import { ParticipantResultMailService } from './services/participant-result-mail.service';
import { ParticipantUpdateService } from './services/participant-update.service';
import { PaymentsService } from './services/payments.service';
import { QrPaymentsService } from './services/qr-payments.service';
import { RegistrationChangesService } from './services/registration-changes.service';
import { RegistrationConfirmationService } from './services/registration-confirmation.service';
import { RegistrationQuestionsService } from './services/registration-questions.service';
import { RegistrationsService } from './services/registrations.service';
import { RoommateWishesService } from './services/roommate-wishes.service';

@Module({
  imports: [AuthModule, PrismaModule, ParticipantAccessModule],
  controllers: [
    PublicRegistrationsController,
    EventRegistrationsController,
    EventPaymentsController,
    EventOverviewController,
    PaymentsController,
    ParticipantRegistrationsController,
    RegistrationChangesController,
    RegistrationQuestionsController,
    QrPaymentsController,
    ParticipantRoommateWishesController,
    EventRoommateWishesController,
  ],
  providers: [
    EventOverviewService,
    EventOverviewRepository,
    RegistrationsService,
    RegistrationConfirmationService,
    ParticipantUpdateService,
    ParticipantUpdatesRepository,
    ParticipantResultMailService,
    RegistrationsRepository,
    EventRegistrationsService,
    EventRegistrationsRepository,
    EventPaymentsService,
    PaymentsService,
    PaymentsRepository,
    ParticipantRegistrationsService,
    ParticipantRegistrationsRepository,
    RegistrationChangesService,
    RegistrationChangesRepository,
    RegistrationQuestionsRepository,
    RegistrationQuestionsService,
    QrPaymentsService,
    QrPaymentsRepository,
    RoommateWishesService,
    RoommateWishesRepository,
  ],
  // Bank pairing (F24) tells the participant about a received payment.
  exports: [ParticipantUpdateService],
})
export class RegistrationsModule {}
