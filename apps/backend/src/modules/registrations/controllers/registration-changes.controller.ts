import {
  ChangeFormDto,
  ChangePreviewDto,
  ChangeProposalDto,
  ManagedChangeDto,
  RegistrationChangeDto,
  RegistrationChangeListDto,
} from '@/modules/registrations/dto/registration-change.dto';
import { ChangeApprovalsService } from '@/modules/registrations/services/change-approvals.service';
import { OrganizerChangesService } from '@/modules/registrations/services/organizer-changes.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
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

// The organizer's side of the participants' change requests (F35-2a) and the
// organizer's own change of a registration (F10-1).
@ApiTags('registration changes')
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
export class RegistrationChangesController {
  constructor(
    private readonly changes: OrganizerChangesService,
    private readonly approvals: ChangeApprovalsService,
  ) {}

  @Get('change-requests')
  @ApiOperation({
    summary: 'Requests waiting for approval, oldest first',
    description: '404 for a foreign or missing event.',
  })
  async listPending(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<RegistrationChangeListDto> {
    return RegistrationChangeListDto.from(
      await this.approvals.listPending({
        organizationId,
        ownerId: user.id,
        eventId,
      }),
      true,
    );
  }

  @Get('registrations/:registrationId/changes')
  @ApiOperation({
    summary: 'Changes of one registration, newest first',
    description:
      'Original and proposed values of a waiting, approved, rejected or ' +
      'executed change. 404 for a registration of another event or organization.',
  })
  async list(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
  ): Promise<RegistrationChangeListDto> {
    return RegistrationChangeListDto.from(
      await this.changes.listManaged(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
      ),
      true,
    );
  }

  @Get('registrations/:registrationId/change-form')
  @ApiOperation({
    summary: 'What the organizer’s edit form offers (F10-1)',
    description:
      'Every term of the event with today’s price, the form’s questions with ' +
      'their version and the answers, and which answers a change must give. ' +
      '404 for a registration of another event or organization.',
  })
  @ApiResponse({ status: 200, type: ChangeFormDto })
  async changeForm(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
  ): Promise<ChangeFormDto> {
    return ChangeFormDto.from(
      await this.changes.changeForm(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
      ),
    );
  }

  @Post('registrations/:registrationId/changes/preview')
  @HttpCode(200)
  @ApiOperation({
    summary: 'What the organizer’s change would do, without making it (F10-1)',
    description:
      'Original and proposed values, the resulting participation of each ' +
      'term, price and balance. Never requires approval. 400 for an invalid ' +
      'change, 409 `change_pending` while a request of the participant ' +
      'waits; 404 for a registration of another event or organization.',
  })
  @ApiResponse({ status: 200, type: ChangePreviewDto })
  async preview(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Body() proposal: ChangeProposalDto,
  ): Promise<ChangePreviewDto> {
    return ChangePreviewDto.from(
      await this.changes.previewManaged(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
        proposal,
      ),
    );
  }

  @Post('registrations/:registrationId/changes')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Makes the organizer’s change at once (F10-1)',
    description:
      'No approval and no self-service deadline; an added term waits for ' +
      'the standard evaluation from the moment it is added. The participant ' +
      'is e-mailed a summary. 409: `registration_stale` (changed meanwhile), ' +
      '`change_pending` (decide the participant’s request first); 400 for an ' +
      'invalid change; 404 for a registration of another event or organization.',
  })
  @ApiResponse({ status: 200, type: RegistrationChangeDto })
  async submit(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Body() body: ManagedChangeDto,
  ): Promise<RegistrationChangeDto> {
    const {
      expectedVersion,
      roommateRegistrationIds,
      expectedRoommateRegistrationIds,
      ...proposal
    } = body;
    return RegistrationChangeDto.from(
      await this.changes.submitManaged(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
        {
          proposal,
          expectedVersion,
          roommateRegistrationIds,
          expectedRoommateRegistrationIds,
        },
        user.id,
      ),
      true,
    );
  }

  @Post('registrations/:registrationId/changes/:changeId/approve')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Approves a request and makes the change once',
    description:
      '409 `registration_stale` when the registration changed after the ' +
      'proposal; 409 `release_consent_required` for a move that gives up a ' +
      'confirmed place without the participant’s consent (reject it instead); ' +
      '409 `change_already_decided` after a rejection. Approving twice ' +
      'returns the approved request without changing anything.',
  })
  async approve(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Param('changeId', ParseUUIDPipe) changeId: string,
  ): Promise<RegistrationChangeDto> {
    return RegistrationChangeDto.from(
      await this.approvals.approve(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
        changeId,
      ),
      true,
    );
  }

  @Post('registrations/:registrationId/changes/:changeId/reject')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rejects a request; the registration stays as it is',
    description:
      '409 `change_already_decided` after an approval. Rejecting twice ' +
      'returns the rejected request.',
  })
  async reject(
    @User() user: Identity,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Param('changeId', ParseUUIDPipe) changeId: string,
  ): Promise<RegistrationChangeDto> {
    return RegistrationChangeDto.from(
      await this.approvals.reject(
        { organizationId, ownerId: user.id, eventId },
        registrationId,
        changeId,
      ),
      true,
    );
  }
}
