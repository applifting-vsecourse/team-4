import {
  TRANSPORT_DIRECTIONS,
  TransportDirection,
} from '@/modules/registrations/domain/registration-needs';
import {
  TransportBoardingDto,
  TransportBoardingInputDto,
} from '@/modules/registrations/dto/transport-boarding.dto';
import { EventTransportDto } from '@/modules/registrations/dto/transport.dto';
import { TransportService } from '@/modules/registrations/services/transport.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Put,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

// Správa akce → Doprava (S5-03) and its boarding checklist (S6-02).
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
      'travellers with phone, note and whether they boarded this journey, ' +
      'never payments or health. 404 for a foreign or missing event.',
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

  @Put('terms/:termId/:direction/travellers/:registrationId/boarding')
  @ApiParam({ name: 'direction', enum: TRANSPORT_DIRECTIONS })
  @ApiOperation({
    summary: 'Marks a shared traveller as boarded on one journey, or not',
    description:
      'The journey is the term, the direction and its date. Only someone on ' +
      'its shared list now can be marked: 409 ' +
      '`transport_traveller_not_on_trip` otherwise, also when the date has ' +
      'moved. Marking changes no participation, payment, capacity or room. ' +
      '404 for a foreign or missing event or term.',
  })
  async setBoarded(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('termId', ParseUUIDPipe) termId: string,
    @Param(
      'direction',
      new ParseEnumPipe(
        Object.fromEntries(TRANSPORT_DIRECTIONS.map((value) => [value, value])),
      ),
    )
    direction: TransportDirection,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: TransportBoardingInputDto,
  ): Promise<TransportBoardingDto> {
    return this.transport.setBoarded(
      { organizationId, ownerId: user.id, eventId },
      { termId, direction, registrationId, tripDate: dto.date },
      dto.isBoarded,
    );
  }
}
