import { EntitlementDto } from '@/modules/plans/dto/entitlement.dto';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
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

// Read-only: the state changes only through activation and renewal.
@ApiTags('plans')
@ApiCookieAuth('better-auth.session_token')
@Controller('organizations/:organizationId')
@UseGuards(AuthenticatedUserGuard)
export class EntitlementsController {
  constructor(private readonly entitlements: EntitlementsService) {}

  @Get('plan')
  @ApiOperation({
    summary: 'The organization’s plan and what it may use now',
    description:
      'Free without a subscription period covering now. 404 for a missing ' +
      'or foreign organization.',
  })
  async ofOrganization(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
  ): Promise<EntitlementDto> {
    const plan = await this.entitlements.planOfOrganization(
      organizationId,
      user.id,
    );
    return EntitlementDto.from(plan.entitlement, plan.usage);
  }

  @Get('events/:eventId/plan')
  @ApiOperation({
    summary: 'What the event may use now, from its organization’s plan',
    description:
      'With the events and the distinct confirmed participants counted ' +
      'toward Free. 404 for a missing or foreign event.',
  })
  async ofEvent(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EntitlementDto> {
    const plan = await this.entitlements.planOfEvent({
      organizationId,
      ownerId: user.id,
      eventId,
    });
    return EntitlementDto.from(plan.entitlement, plan.usage);
  }
}
