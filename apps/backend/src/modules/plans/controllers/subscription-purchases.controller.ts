import {
  PurchaseOptionsDto,
  PurchasePaymentDto,
  StartPurchaseDto,
  SubscriptionPurchaseDto,
} from '@/modules/plans/dto/subscription-purchase.dto';
import { SubscriptionPurchasesService } from '@/modules/plans/services/subscription-purchases.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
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

// Nastavení organizace → Tarif a platby: activation, manual renewal and change
// of interval with a simulated payment. No money is charged and no invoice is issued.
@ApiTags('plans')
@ApiCookieAuth('better-auth.session_token')
@Controller('organizations/:organizationId/plan')
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class SubscriptionPurchasesController {
  constructor(private readonly purchases: SubscriptionPurchasesService) {}

  @Get('options')
  @ApiOperation({
    summary: 'The plans the organization can buy now, with price and period',
    description:
      'Without a running subscription both plans as an activation; with ' +
      'one, the renewal of its plan and the change to the other, both ' +
      'continuing where the paid time ends; nothing while a change is ' +
      'scheduled. Choosing one stores nothing. 404 for a missing or foreign ' +
      'organization.',
  })
  async options(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
  ): Promise<PurchaseOptionsDto> {
    return PurchaseOptionsDto.from(
      await this.purchases.options(organizationId, user.id),
    );
  }

  @Post('purchases')
  @ApiOperation({
    summary: 'Confirms the summary: a pending purchase to pay',
    description:
      'Grants nothing until its payment succeeds. 409 ' +
      '`plan_change_scheduled` while a change of plan waits to start, 409 ' +
      '`submission_key_reused` for a key sent before with another plan.',
  })
  @ApiResponse({ status: 201, type: SubscriptionPurchaseDto })
  @ApiResponse({
    status: 200,
    type: SubscriptionPurchaseDto,
    description: 'A repeat of a confirmed purchase: nothing is added.',
  })
  async start(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() body: StartPurchaseDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SubscriptionPurchaseDto> {
    const { created, purchase } = await this.purchases.start(
      organizationId,
      user.id,
      body,
    );
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return SubscriptionPurchaseDto.from(purchase);
  }

  @Get('purchases/:purchaseId')
  @ApiOperation({
    summary: 'A purchase and its result',
    description:
      'Answers a lost response without starting anything. 404 for a ' +
      'missing or foreign purchase.',
  })
  async get(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('purchaseId', ParseUUIDPipe) purchaseId: string,
  ): Promise<SubscriptionPurchaseDto> {
    return SubscriptionPurchaseDto.from(
      await this.purchases.get(organizationId, user.id, purchaseId),
    );
  }

  @Post('purchases/:purchaseId/payment')
  @HttpCode(200)
  @ApiOperation({
    summary: 'The simulated payment of a pending purchase',
    description:
      'Succeeded adds the period in the same transaction; failed adds ' +
      'nothing and keeps the current plan. A completed purchase returns its ' +
      'result unchanged, whatever the outcome sent. 409 ' +
      '`plan_change_scheduled` when a change of plan was scheduled meanwhile.',
  })
  @ApiResponse({ status: 200, type: SubscriptionPurchaseDto })
  async pay(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('purchaseId', ParseUUIDPipe) purchaseId: string,
    @Body() body: PurchasePaymentDto,
  ): Promise<SubscriptionPurchaseDto> {
    return SubscriptionPurchaseDto.from(
      await this.purchases.pay(
        organizationId,
        user.id,
        purchaseId,
        body.outcome,
      ),
    );
  }
}
