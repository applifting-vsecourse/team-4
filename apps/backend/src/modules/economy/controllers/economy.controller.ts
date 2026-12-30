import {
  EventEconomyDto,
  EventExpenseDto,
} from '@/modules/economy/dto/event-economy.dto';
import {
  ExpenseInputDto,
  NewExpenseDto,
} from '@/modules/economy/dto/expense-input.dto';
import { EconomyService } from '@/modules/economy/services/economy.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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

// Správa akce → Ekonomika: the event's income against paid expenses.
// Premium: every route answers 403 `premium_required` in Free. Refunds are part
// of the registration's payments and stay open.
@ApiTags('economy')
@ApiCookieAuth('better-auth.session_token')
@Controller('organizations/:organizationId/events/:eventId')
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class EconomyController {
  constructor(private readonly economy: EconomyService) {}

  @Get('economy')
  @ApiOperation({
    summary: 'Economic overview of an event',
    description:
      'Expected and actual income side by side, refunds, paid expenses and ' +
      'both results, all computed from the stored records. 404 for a ' +
      'foreign or missing event.',
  })
  async overview(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventEconomyDto> {
    return EventEconomyDto.from(
      await this.economy.overview({
        organizationId,
        ownerId: user.id,
        eventId,
      }),
    );
  }

  @Post('expenses')
  @ApiOperation({
    summary: 'Add a paid expense',
    description:
      '400 `paid_on_future` for a date after today in Europe/Prague. ' +
      '200 with the saved expense for a repeated submission, 409 ' +
      '`submission_key_reused` when the key returns with other values.',
  })
  @ApiResponse({ status: 201, type: EventExpenseDto })
  @ApiResponse({
    status: 200,
    type: EventExpenseDto,
    description: 'A repeated submission; nothing new was saved.',
  })
  async add(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: NewExpenseDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<EventExpenseDto> {
    const { created, expense } = await this.economy.addExpense(
      { organizationId, ownerId: user.id, eventId },
      { ...dto, note: dto.note ?? null },
    );
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return EventExpenseDto.from(expense);
  }

  @Put('expenses/:expenseId')
  @ApiOperation({ summary: 'Change a paid expense' })
  async change(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @Body() dto: ExpenseInputDto,
  ): Promise<EventExpenseDto> {
    return EventExpenseDto.from(
      await this.economy.changeExpense(
        { organizationId, ownerId: user.id, eventId },
        expenseId,
        { ...dto, note: dto.note ?? null },
      ),
    );
  }

  @Delete('expenses/:expenseId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a paid expense' })
  async remove(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
  ): Promise<void> {
    await this.economy.removeExpense(
      { organizationId, ownerId: user.id, eventId },
      expenseId,
    );
  }
}
