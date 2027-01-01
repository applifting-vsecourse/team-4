import { PrismaModule } from '@/core/prisma/prisma.module';
import { RateLimitModule } from '@/core/rate-limit/rate-limit.module';
import { ParticipantAccessModule } from '@/modules/participant-access/participant-access.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { EventPaymentsController } from './controllers/event-payments.controller';
import { EventRegistrationsController } from './controllers/event-registrations.controller';
import { EventRoommateWishesController } from './controllers/event-roommate-wishes.controller';
import { EventToDoController } from './controllers/event-to-do.controller';
import { ParticipantRegistrationsController } from './controllers/participant-registrations.controller';
import { ParticipantRoommateWishesController } from './controllers/participant-roommate-wishes.controller';
import { PaymentsController } from './controllers/payments.controller';
import { PublicRegistrationsController } from './controllers/public-registrations.controller';
import { QrPaymentsController } from './controllers/qr-payments.controller';
import { RefundsController } from './controllers/refunds.controller';
import { RegistrationChangesController } from './controllers/registration-changes.controller';
import { RegistrationEmailsController } from './controllers/registration-emails.controller';
import { RegistrationQuestionsController } from './controllers/registration-questions.controller';
import { TransportController } from './controllers/transport.controller';
import { ChangeApprovalsRepository } from './repositories/change-approvals.repository';
import { EmailDeliveriesRepository } from './repositories/email-deliveries.repository';
import { EventRegistrationsRepository } from './repositories/event-registrations.repository';
import { EventToDoRepository } from './repositories/event-to-do.repository';
import { OrganizerChangesRepository } from './repositories/organizer-changes.repository';
import { ParticipantChangesRepository } from './repositories/participant-changes.repository';
import { ParticipantRegistrationsRepository } from './repositories/participant-registrations.repository';
import { ParticipantUpdatesRepository } from './repositories/participant-updates.repository';
import { PaymentsRepository } from './repositories/payments.repository';
import { QrPaymentsRepository } from './repositories/qr-payments.repository';
import { RefundsRepository } from './repositories/refunds.repository';
import { RegistrationEmailsRepository } from './repositories/registration-emails.repository';
import { RegistrationQuestionsRepository } from './repositories/registration-questions.repository';
import { RegistrationsRepository } from './repositories/registrations.repository';
import { RoommateWishesRepository } from './repositories/roommate-wishes.repository';
import { TransportRepository } from './repositories/transport.repository';
import { ChangeApprovalsService } from './services/change-approvals.service';
import { EmailRecoveryService } from './services/email-recovery.service';
import { EventPaymentsService } from './services/event-payments.service';
import { EventRegistrationsService } from './services/event-registrations.service';
import { EventToDoService } from './services/event-to-do.service';
import { OrganizerChangesService } from './services/organizer-changes.service';
import { ParticipantChangesService } from './services/participant-changes.service';
import { ParticipantRegistrationsService } from './services/participant-registrations.service';
import { ParticipantResultMailService } from './services/participant-result-mail.service';
import { ParticipantUpdateService } from './services/participant-update.service';
import { PaymentsService } from './services/payments.service';
import { QrPaymentsService } from './services/qr-payments.service';
import { RefundsService } from './services/refunds.service';
import { RegistrationConfirmationService } from './services/registration-confirmation.service';
import { RegistrationEmailsService } from './services/registration-emails.service';
import { RegistrationQuestionsService } from './services/registration-questions.service';
import { RegistrationsService } from './services/registrations.service';
import { RoommateWishesService } from './services/roommate-wishes.service';
import { TransportService } from './services/transport.service';

@Module({
  imports: [
    AuthModule,
    PrismaModule,
    ParticipantAccessModule,
    RateLimitModule,
    PlansModule,
  ],
  controllers: [
    PublicRegistrationsController,
    EventRegistrationsController,
    EventPaymentsController,
    EventToDoController,
    RegistrationEmailsController,
    PaymentsController,
    RefundsController,
    ParticipantRegistrationsController,
    RegistrationChangesController,
    RegistrationQuestionsController,
    QrPaymentsController,
    ParticipantRoommateWishesController,
    EventRoommateWishesController,
    TransportController,
  ],
  providers: [
    TransportService,
    TransportRepository,
    EventToDoService,
    EventToDoRepository,
    RegistrationsService,
    RegistrationConfirmationService,
    EmailDeliveriesRepository,
    RegistrationEmailsService,
    RegistrationEmailsRepository,
    EmailRecoveryService,
    ParticipantUpdateService,
    ParticipantUpdatesRepository,
    ParticipantResultMailService,
    RegistrationsRepository,
    EventRegistrationsService,
    EventRegistrationsRepository,
    EventPaymentsService,
    PaymentsService,
    PaymentsRepository,
    RefundsService,
    RefundsRepository,
    ParticipantRegistrationsService,
    ParticipantRegistrationsRepository,
    ParticipantChangesService,
    ParticipantChangesRepository,
    OrganizerChangesService,
    OrganizerChangesRepository,
    ChangeApprovalsService,
    ChangeApprovalsRepository,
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
