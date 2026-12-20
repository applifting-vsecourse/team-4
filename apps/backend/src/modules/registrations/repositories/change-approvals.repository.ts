import { PrismaService } from '@/core/prisma/prisma.service';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { ChangePlan } from '@/modules/registrations/domain/registration-change';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import {
  applyChange,
  lockQuestions,
  lockTerms,
  planOf,
  withLivePlan,
} from '@/modules/registrations/repositories/registration-change-engine';
import {
  ChangeRow,
  changeSelect,
  Db,
  DecisionOutcome,
  inScope,
  invalid,
  needsConsent,
  RegistrationChangeModel,
  snapshotSelect,
  StoredProposal,
  storedSummary,
  toModel,
} from '@/modules/registrations/repositories/registration-change-records';
import { Injectable } from '@nestjs/common';

/** The organizer's decisions on the participant's requests (F35-2a). */
@Injectable()
export class ChangeApprovalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Requests waiting for the organizer, oldest first. */
  async findPending(
    scope: EventScope,
  ): Promise<RegistrationChangeModel[] | null> {
    const event = await this.prisma.event.findFirst({
      where: {
        id: scope.eventId,
        organizationId: scope.organizationId,
        organization: { ownerId: scope.ownerId },
      },
      select: { id: true },
    });
    if (!event) return null;
    const rows = await this.prisma.registrationChange.findMany({
      where: { eventId: scope.eventId, status: 'pending' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: changeSelect,
    });
    return Promise.all(rows.map((row) => withLivePlan(this.prisma, row)));
  }

  async approve(
    scope: EventScope,
    registrationId: string,
    changeId: string,
    now: Date,
  ): Promise<DecisionOutcome> {
    return this.decide(
      scope,
      registrationId,
      changeId,
      async (tx, row) => {
        const proposal = row.proposal as unknown as StoredProposal;
        await lockQuestions(tx, scope.eventId, proposal);
        const snapshot = await tx.registration.findUniqueOrThrow({
          where: { id: registrationId },
          select: snapshotSelect,
        });
        // Never overwrite data that changed after the participant confirmed.
        if (proposal.baseVersion !== snapshot.version) return { kind: 'stale' };
        let plan: ChangePlan;
        try {
          await lockTerms(tx, snapshot, proposal);
          // Approved as filed: a question added since is asked for later.
          plan = await planOf(tx, snapshot, proposal, now, 'request');
        } catch (error) {
          return invalid(error);
        }
        // A request filed before S3-01 never asked to give up a confirmed place.
        if (plan.moves.some((move) => needsConsent(move))) {
          return { kind: 'release_consent_required', plan };
        }
        await applyChange(tx, snapshot, plan, now);
        const updated = await tx.registrationChange.update({
          where: { id: changeId },
          data: {
            status: 'approved',
            decidedAt: now,
            summary: storedSummary(plan),
          },
          select: changeSelect,
        });
        await queueParticipantUpdate(tx, {
          registrationId,
          reason: 'requestApproved',
          dedupKey: `change-decided:${changeId}`,
          changeId,
        });
        return { kind: 'decided', change: toModel(updated) };
      },
      'approved',
    );
  }

  async reject(
    scope: EventScope,
    registrationId: string,
    changeId: string,
    now: Date,
  ): Promise<DecisionOutcome> {
    return this.decide(
      scope,
      registrationId,
      changeId,
      async (tx) => {
        const updated = await tx.registrationChange.update({
          where: { id: changeId },
          data: { status: 'rejected', decidedAt: now },
          select: changeSelect,
        });
        await queueParticipantUpdate(tx, {
          registrationId,
          reason: 'requestRejected',
          dedupKey: `change-decided:${changeId}`,
          changeId,
        });
        return { kind: 'decided', change: toModel(updated) };
      },
      'rejected',
    );
  }

  private async decide(
    scope: EventScope,
    registrationId: string,
    changeId: string,
    run: (tx: Db, row: ChangeRow) => Promise<DecisionOutcome>,
    wanted: 'approved' | 'rejected',
  ): Promise<DecisionOutcome> {
    const owned = await this.prisma.registrationChange.findFirst({
      where: { id: changeId, registrationId, registration: inScope(scope) },
      select: { id: true },
    });
    if (!owned) return { kind: 'not_found' };
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "registration"
        WHERE "id" = ${registrationId}::uuid FOR UPDATE`;
      const row = await tx.registrationChange.findUniqueOrThrow({
        where: { id: changeId },
        select: changeSelect,
      });
      if (row.status !== 'pending') {
        const change = toModel(row);
        return row.status === wanted
          ? { kind: 'already_decided', change }
          : { kind: 'conflict', change };
      }
      return run(tx, row);
    });
  }
}
