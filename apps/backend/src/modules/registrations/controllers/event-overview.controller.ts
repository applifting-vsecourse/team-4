import { EventOverviewDto } from '@/modules/registrations/dto/event-overview.dto';
import { EventOverviewService } from '@/modules/registrations/services/event-overview.service';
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

// Správa akce → Přehled: registrations, accommodation and payments (F36).
@ApiTags('registrations')
@ApiCookieAuth('better-auth.session_token')
@Controller('organizations/:organizationId/events/:eventId/overview')
@UseGuards(AuthenticatedUserGuard)
export class EventOverviewController {
  constructor(private readonly overview: EventOverviewService) {}

  @Get()
  @ApiOperation({
    summary: 'Summary of an event’s registrations, accommodation and payments',
    description:
      'People are registrations with a term not cancelled, each once; ' +
      'participations are summed per term. A room counts only when saved ' +
      'for a confirmed participation. Received money includes payments of ' +
      'cancelled registrations; the debt sums the remaining debts of active ' +
      'ones. 404 for a foreign or missing event.',
  })
  async get(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventOverviewDto> {
    return EventOverviewDto.from(
      await this.overview.get({ organizationId, ownerId: user.id, eventId }),
    );
  }
}
