import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ChangePlan,
  ChangeProposal,
  ChangeSummary,
  InvalidChangeError,
  RoommateWishChange,
} from '@/modules/registrations/domain/registration-change';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import {
  applyChange,
  changesOf,
  hasPending,
  lockQuestions,
  lockTerms,
  planOf,
} from '@/modules/registrations/repositories/registration-change-engine';
import {
  ChangeForm,
  changeSelect,
  Db,
  invalid,
  isRoommatesOnly,
  PreviewOutcome,
  RegistrationChangeModel,
  roommatesOnlyPlan,
  snapshotSelect,
  storedProposal,
  storedSummary,
  subjectOf,
  SubmitOutcome,
  termInfoSelect,
  termOrder,
  toModel,
  toTermInfo,
} from '@/modules/registrations/repositories/registration-change-records';
import {
  EventScope,
  organizerRegistration,
} from '@/shared/auth/organizer-scope';
import { Injectable } from '@nestjs/common';

/** The organizer's own changes of a registration of the event (F10-1). */
@Injectable()
export class OrganizerChangesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Changes of a registration of the scope's event, newest first. */
  async findManaged(
    scope: EventScope,
    registrationId: string,
  ): Promise<RegistrationChangeModel[] | null> {
    return changesOf(this.prisma, {
      id: registrationId,
      ...organizerRegistration(scope),
    });
  }

  /** The organizer's edit form of a registration of the scope's event (F10-1). */
  async findChangeForm(
    scope: EventScope,
    registrationId: string,
  ): Promise<ChangeForm | null> {
    const snapshot = await this.prisma.registration.findFirst({
      where: { id: registrationId, ...organizerRegistration(scope) },
      select: snapshotSelect,
    });
    if (!snapshot) return null;
    const terms = await this.prisma.eventTerm.findMany({
      where: { eventId: snapshot.eventId },
      orderBy: termOrder,
      select: termInfoSelect,
    });
    return {
      subject: subjectOf(snapshot),
      availableTerms: terms.map(toTermInfo),
    };
  }

  /** What the organizer's change would do, without making it. */
  async previewManaged(
    scope: EventScope,
    registrationId: string,
    proposal: ChangeProposal,
  ): Promise<PreviewOutcome> {
    const snapshot = await this.prisma.registration.findFirst({
      where: { id: registrationId, ...organizerRegistration(scope) },
      select: snapshotSelect,
    });
    if (!snapshot) return { kind: 'not_found' };
    if (await hasPending(this.prisma, registrationId)) {
      return { kind: 'change_pending' };
    }
    try {
      const plan = await planOf(
        this.prisma,
        snapshot,
        proposal,
        new Date(),
        'organizer',
      );
      return { kind: 'preview', preview: { version: snapshot.version, plan } };
    } catch (error) {
      return invalid(error);
    }
  }

  /**
   * Makes the organizer's change at once, without approval or the
   * self-service deadline, and records who made it. Locks like the
   * participant's change; a waiting request of the participant is decided
   * first. The participant is told about every saved change.
   */
  async submitManaged(
    scope: EventScope,
    registrationId: string,
    input: {
      proposal: ChangeProposal;
      expectedVersion: number;
      roommateRegistrationIds?: readonly string[];
      expectedRoommateRegistrationIds?: readonly string[];
      saveRoommates?: (
        tx: Db,
        ids: readonly string[],
        expectedIds: readonly string[],
      ) => Promise<
        | { result: 'saved'; change: RoommateWishChange }
        | { result: 'invalid'; message: string }
        | { result: 'stale' | 'unchanged' }
        | null
      >;
    },
    authorId: string,
    now: Date,
  ): Promise<
    Extract<
      SubmitOutcome,
      {
        kind:
          | 'applied'
          | 'not_found'
          | 'stale'
          | 'roommate_stale'
          | 'change_pending'
          | 'invalid'
          | 'roommate_invalid';
      }
    >
  > {
    return this.prisma.$transaction(async (tx) => {
      const found = await tx.registration.findFirst({
        where: { id: registrationId, ...organizerRegistration(scope) },
        select: { id: true },
      });
      if (!found) return { kind: 'not_found' };
      await tx.$queryRaw`
        SELECT "id" FROM "registration"
        WHERE "id" = ${registrationId}::uuid FOR UPDATE`;
      await lockQuestions(tx, scope.eventId, input.proposal);
      const snapshot = await tx.registration.findUniqueOrThrow({
        where: { id: registrationId },
        select: snapshotSelect,
      });
      if (snapshot.version !== input.expectedVersion) return { kind: 'stale' };
      if (await hasPending(tx, registrationId)) {
        return { kind: 'change_pending' };
      }

      const roommatesOnly = isRoommatesOnly(
        input.proposal,
        input.roommateRegistrationIds,
      );
      let plan: ChangePlan;
      if (roommatesOnly) {
        plan = roommatesOnlyPlan(snapshot);
      } else {
        try {
          await lockTerms(tx, snapshot, input.proposal);
          plan = await planOf(tx, snapshot, input.proposal, now, 'organizer');
        } catch (error) {
          return invalid(error);
        }
      }

      let roommateChange: RoommateWishChange | undefined;
      if (input.roommateRegistrationIds !== undefined) {
        if (!input.saveRoommates)
          return invalid(new InvalidChangeError('no_change'));
        const saved = await input.saveRoommates(
          tx,
          input.roommateRegistrationIds,
          input.expectedRoommateRegistrationIds ?? [],
        );
        if (!saved) return { kind: 'not_found' };
        if (saved.result === 'stale') return { kind: 'roommate_stale' };
        if (saved.result === 'invalid')
          return { kind: 'roommate_invalid', message: saved.message };
        if (saved.result === 'saved') roommateChange = saved.change;
        if (roommatesOnly && saved.result === 'unchanged')
          return invalid(new InvalidChangeError('no_change'));
      }

      if (!roommatesOnly) await applyChange(tx, snapshot, plan, now);
      const summary: ChangeSummary = {
        ...plan.summary,
        roommates: roommateChange ?? null,
      };
      const row = await tx.registrationChange.create({
        data: {
          registrationId,
          eventId: snapshot.eventId,
          status: 'applied',
          decidedAt: now,
          authorId,
          proposal: storedProposal(input.proposal, snapshot.version),
          summary: storedSummary({
            kinds: roommatesOnly ? ['roommates'] : plan.kinds,
            summary,
          }),
        },
        select: changeSelect,
      });
      // After the recomputation, so the message shows the saved result.
      await queueParticipantUpdate(tx, {
        registrationId,
        reason: 'organizerChange',
        dedupKey: `change-applied:${row.id}`,
        changeId: row.id,
      });
      return { kind: 'applied', change: toModel(row) };
    });
  }
}
