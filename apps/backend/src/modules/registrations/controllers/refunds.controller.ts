import { RegistrationDetailDto } from '@/modules/registrations/dto/managed-registration.dto';
import {
  RefundInputDto,
  RefundUpdateDto,
} from '@/modules/registrations/dto/refund-input.dto';
import { RefundsService } from '@/modules/registrations/services/refunds.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Delete,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';

// Manual evidence of refunds already made to a participant (S6-01).
@ApiTags('registrations')
@ApiCookieAuth('better-auth.session_token')
@Controller(
  'organizations/:organizationId/events/:eventId/registrations/:registrationId/refunds',
)
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Post()
  @ApiOperation({
    summary: 'Record a refund already made',
    description:
      'The app moves no money; this records a transfer made elsewhere and ' +
      'lowers what the registration has paid. 400 `refunded_on_future`, 409 ' +
      '`refund_exceeds_payments` above the not yet refunded payments, 409 ' +
      '`submission_key_reused`, 404 for a foreign or missing registration. ' +
      'Returns the registration with its recomputed balance.',
  })
  @ApiResponse({ status: 201, type: RegistrationDetailDto })
  @ApiResponse({
    status: 200,
    type: RegistrationDetailDto,
    description: 'A repeat of a saved request: nothing is added.',
  })
  async record(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Body() dto: RefundInputDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RegistrationDetailDto> {
    const { created, registration } = await this.refunds.record(
      { organizationId, ownerId: user.id, eventId },
      registrationId,
      { ...dto, note: dto.note ?? null },
    );
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return RegistrationDetailDto.from(registration);
  }

  @Put(':refundId')
  @ApiOperation({
    summary: 'Correct a recorded refund',
    description:
      'Changes the record, not the bank transfer. Same errors as recording.',
  })
  @ApiResponse({ status: 200, type: RegistrationDetailDto })
  async correct(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: RefundUpdateDto,
  ): Promise<RegistrationDetailDto> {
    const { registration } = await this.refunds.correct(
      { organizationId, ownerId: user.id, eventId },
      registrationId,
      refundId,
      { ...dto, note: dto.note ?? null },
    );
    return RegistrationDetailDto.from(registration);
  }

  @Delete(':refundId')
  @ApiOperation({
    summary: 'Remove a recorded refund',
    description: 'Removes the record, not the bank transfer.',
  })
  @ApiResponse({ status: 200, type: RegistrationDetailDto })
  async remove(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
  ): Promise<RegistrationDetailDto> {
    return RegistrationDetailDto.from(
      await this.refunds.remove(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
        refundId,
      ),
    );
  }
}
