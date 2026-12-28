import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { changedBalance } from '@/modules/registrations/domain/participant-update';
import {
  ChangePlan,
  ChangeProposal,
  EventTermInfo,
} from '@/modules/registrations/domain/registration-change';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import {
  applyChange,
  changesOf,
  hasPending,
  lockQuestions,
  lockTerms,
  planOf,
  saveHealth,
} from '@/modules/registrations/repositories/registration-change-engine';
import {
  changeSelect,
  changesOnlyHealth,
  invalid,
  isRoommatesOnly,
  needsConsent,
  PreviewOutcome,
  RegistrationChangeModel,
  snapshotSelect,
  storedProposal,
  storedSummary,
  SubmitOutcome,
  termInfoSelect,
  termOrder,
  toModel,
  toTermInfo,
  withoutHealth,
} from '@/modules/registrations/repositories/registration-change-records';
import { Injectable } from '@nestjs/common';

/** The participant's changes of an own registration (F35-2a). */
@Injectable()
export class ParticipantChangesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The participant's own changes of one registration, newest first. */
  async findOwn(
    accountId: string,
    registrationId: string,
  ): Promise<RegistrationChangeModel[] | null> {
    return changesOf(this.prisma, {
      id: registrationId,
      participantAccountId: accountId,
    });
  }

  /** The event's terms the registration could move to, by start. */
  /** Null for a registration of another account, the same as a missing one. */
  async availableTerms(
    accountId: string,
    registrationId: string,
  ): Promise<EventTermInfo[] | null> {
    const registration = await this.prisma.registration.findFirst({
      where: { id: registrationId, participantAccountId: accountId },
      select: {
        event: {
          select: { terms: { orderBy: termOrder, select: termInfoSelect } },
        },
      },
    });
    return registration && registration.event.terms.map(toTermInfo);
  }

  async preview(
    accountId: string,
    registrationId: string,
    proposal: ChangeProposal,
  ): Promise<PreviewOutcome> {
    const snapshot = await this.prisma.registration.findFirst({
      where: { id: registrationId, participantAccountId: accountId },
      select: snapshotSelect,
    });
    if (!snapshot) return { kind: 'not_found' };
    const isPending = await hasPending(this.prisma, registrationId);
    try {
      const plan = await planOf(this.prisma, snapshot, proposal, new Date());
      // A waiting request blocks every change but the health note (#561).
      if (isPending && !changesOnlyHealth(plan))
        return { kind: 'change_pending' };
      return { kind: 'preview', preview: { version: snapshot.version, plan } };
    } catch (error) {
      if (isPending) return { kind: 'change_pending' };
      return invalid(error);
    }
  }

  /**
   * Executes the change or files it as a request. The registration is locked,
   * then the terms it touches in id order (the serialization point shared with
   * registering and room changes); a failure leaves nothing half done.
   */
  async submit(
    accountId: string,
    registrationId: string,
    input: {
      proposal: ChangeProposal;
      expectedVersion: number;
      expectsApproval: boolean;
      roommateRegistrationIds?: readonly string[];
      saveRoommates?: (
        tx: Prisma.TransactionClient,
      ) => Promise<
        { result: 'saved' } | { result: 'invalid'; message: string } | null
      >;
    },
    now: Date,
  ): Promise<SubmitOutcome> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string; eventId: string }[]>`
        SELECT "id", "eventId" FROM "registration"
        WHERE "id" = ${registrationId}::uuid
          AND "participantAccountId" = ${accountId}::uuid
        FOR UPDATE`;
      if (locked.length === 0) return { kind: 'not_found' };
      await lockQuestions(tx, locked[0]!.eventId, input.proposal);
      const snapshot = await tx.registration.findUniqueOrThrow({
        where: { id: registrationId },
        select: snapshotSelect,
      });
      if (snapshot.version !== input.expectedVersion) return { kind: 'stale' };
      const isPending = await hasPending(tx, registrationId);

      const hasOnlyRoommates = isRoommatesOnly(
        input.proposal,
        input.roommateRegistrationIds,
      );
      if (hasOnlyRoommates) {
        if (!input.saveRoommates)
          return { kind: 'roommate_invalid', message: 'Výběr nelze uložit.' };
        const saved = await input.saveRoommates(tx);
        if (!saved) return { kind: 'not_found' };
        if (saved.result === 'invalid')
          return { kind: 'roommate_invalid', message: saved.message };
        return { kind: 'roommates_applied' };
      }

      let plan: ChangePlan;
      try {
        await lockTerms(tx, snapshot, input.proposal);
        plan = await planOf(tx, snapshot, input.proposal, now);
      } catch (error) {
        if (isPending) return { kind: 'change_pending' };
        return invalid(error);
      }
      // A waiting request blocks every change but the health note, which is
      // saved at once and leaves the request to its approval (#561).
      if (isPending) {
        if (!changesOnlyHealth(plan)) return { kind: 'change_pending' };
        if (input.roommateRegistrationIds !== undefined) {
          if (!input.saveRoommates)
            return { kind: 'roommate_invalid', message: 'Výběr nelze uložit.' };
          const saved = await input.saveRoommates(tx);
          if (!saved) return { kind: 'not_found' };
          if (saved.result === 'invalid')
            return { kind: 'roommate_invalid', message: saved.message };
        }
        const change = await saveHealth(tx, snapshot, plan, now, null);
        return { kind: 'applied', change };
      }
      if (plan.moves.some((move) => needsConsent(move))) {
        return { kind: 'release_consent_required', plan };
      }
      if (plan.requiresApproval !== input.expectsApproval) {
        return { kind: 'approval_changed', plan };
      }

      if (input.roommateRegistrationIds !== undefined) {
        if (!input.saveRoommates)
          return { kind: 'roommate_invalid', message: 'Výběr nelze uložit.' };
        const saved = await input.saveRoommates(tx);
        if (!saved) return { kind: 'not_found' };
        if (saved.result === 'invalid')
          return { kind: 'roommate_invalid', message: saved.message };
      }

      if (plan.requiresApproval) {
        // The health note does not wait: it is saved now, and the request is
        // made on the registration as it is after that. A note alone touches
        // no term, so it never gets here and `waiting` always holds a change.
        const baseVersion =
          plan.health === null
            ? snapshot.version
            : (await saveHealth(tx, snapshot, plan, now, null),
              snapshot.version + 1);
        const waiting = withoutHealth(plan);
        const row = await tx.registrationChange.create({
          data: {
            registrationId,
            eventId: snapshot.eventId,
            status: 'pending',
            proposal: storedProposal(input.proposal, baseVersion),
            summary: storedSummary(waiting),
          },
          select: changeSelect,
        });
        await queueParticipantUpdate(tx, {
          registrationId,
          reason: 'requestReceived',
          dedupKey: `change-received:${row.id}`,
          changeId: row.id,
          proposal: plan.summary.terms,
        });
        return { kind: 'requested', change: toModel(row, waiting) };
      }
      await applyChange(tx, snapshot, plan, now);
      const row = await tx.registrationChange.create({
        data: {
          registrationId,
          eventId: snapshot.eventId,
          status: 'applied',
          decidedAt: now,
          proposal: storedProposal(input.proposal, snapshot.version),
          summary: storedSummary(plan),
        },
        select: changeSelect,
      });
      // The participant sees their own change; only a new amount is mailed.
      if (
        changedBalance(
          plan.summary.original.balanceMinor,
          plan.summary.proposed.balanceMinor,
        )
      ) {
        await queueParticipantUpdate(tx, {
          registrationId,
          reason: 'balanceChanged',
          dedupKey: `change-applied:${row.id}`,
        });
      }
      return { kind: 'applied', change: toModel(row) };
    });
  }
}
