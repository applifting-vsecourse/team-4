import { RegistrationEmailListDto } from '@/modules/registrations/dto/registration-email.dto';
import { RegistrationEmailsService } from '@/modules/registrations/services/registration-emails.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('registrations')
@ApiCookieAuth('better-auth.session_token')
@Controller(
  'organizations/:organizationId/events/:eventId/registrations/:registrationId/emails',
)
@UseGuards(AuthenticatedUserGuard)
export class RegistrationEmailsController {
  constructor(private readonly emails: RegistrationEmailsService) {}

  @Get()
  @ApiOperation({
    summary: 'Transactional e-mails sent to a registration, newest first',
    description:
      'Type, recipient, time, state and a failure code of each message; never ' +
      'its content, links, provider text or health data. 404 for a ' +
      'registration of another event or organization, the same as a missing one.',
  })
  async list(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
  ): Promise<RegistrationEmailListDto> {
    return RegistrationEmailListDto.from(
      await this.emails.list(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
      ),
    );
  }
}
