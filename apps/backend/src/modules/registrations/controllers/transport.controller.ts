import { EventTransportDto } from '@/modules/registrations/dto/transport.dto';
import { TransportService } from '@/modules/registrations/services/transport.service';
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

// Správa akce → Doprava (S5-03).
@ApiTags('registrations')
@ApiCookieAuth('better-auth.session_token')
@Controller('organizations/:organizationId/events/:eventId/transport')
@UseGuards(AuthenticatedUserGuard)
export class TransportController {
  constructor(private readonly transport: TransportService) {}

  @Get()
  @ApiOperation({
    summary: 'Journeys of an event per term and direction',
    description:
      'Confirmed terms without a free day between them form one stay: it ' +
      'arrives at the start of its first term and leaves at the end of its ' +
      'last, with no journey between. Each separate stay uses the same ' +
      'choice. Counts own, shared and unanswered; lists the shared ' +
      'travellers with phone and note, never payments or health. 404 for a ' +
      'foreign or missing event.',
  })
  async get(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventTransportDto> {
    return EventTransportDto.from(
      await this.transport.trips({ organizationId, ownerId: user.id, eventId }),
    );
  }
}
