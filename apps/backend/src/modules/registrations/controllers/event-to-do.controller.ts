import { EventToDoDto } from '@/modules/registrations/dto/event-to-do.dto';
import { EventToDoService } from '@/modules/registrations/services/event-to-do.service';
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

// Správa akce → Přehled → K vyřízení (F36).
@ApiTags('registrations')
@ApiCookieAuth('better-auth.session_token')
@Controller('organizations/:organizationId/events/:eventId/to-do')
@UseGuards(AuthenticatedUserGuard)
export class EventToDoController {
  constructor(private readonly toDo: EventToDoService) {}

  @Get()
  @ApiOperation({
    summary: 'What waits for the organizer on an event',
    description:
      'Change requests waiting for a decision, and per term the ' +
      'participations waiting for the evaluation and the confirmed ones ' +
      'without a saved room. 404 for a foreign or missing event.',
  })
  async get(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventToDoDto> {
    return EventToDoDto.from(
      await this.toDo.get({ organizationId, ownerId: user.id, eventId }),
    );
  }
}
