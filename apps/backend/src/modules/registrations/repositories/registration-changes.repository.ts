import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  answersSelect,
  GENDER_ATTRIBUTE,
} from '@/modules/accommodation/domain/attributes';
import { lockedRules } from '@/modules/accommodation/repositories/accommodation-rules.repository';
import { answerChanged } from '@/modules/accommodation/repositories/determination-lapse';
import {
  confirmedTermsOf,
  termInputsChanged,
  termLayoutChanged,
} from '@/modules/accommodation/repositories/term-inputs';
import { fromDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { netPaidMinor } from '@/modules/registrations/domain/managed-registration';
import { changedBalance } from '@/modules/registrations/domain/participant-update';
import { formOf } from '@/modules/registrations/domain/questions';
import {
  changedFields,
  ChangeKind,
  ChangeMode,
  changeNeedsOf,
  ChangePlan,
  ChangeProposal,
  ChangeSubject,
  ChangeSummary,
  EventTermInfo,
  InvalidChangeError,
  planChange,
  RoommateWishChange,
} from '@/modules/registrations/domain/registration-change';
import {
  needsOf,
  needsSelect,
} from '@/modules/registrations/domain/registration-needs';
import { queueParticipantUpdate } from '@/modules/registrations/repositories/participant-update-queue';
import { questionSelect } from '@/modules/registrations/repositories/registration-questions.repository';
import { Injectable } from '@nestjs/common';

type Db = Prisma.TransactionClient;

const termOrder = [
  { startDate: 'asc' },
  { id: 'asc' },
] satisfies Prisma.EventTermOrderByWithRelationInput[];

const termInfoSelect = {
  id: true,
  label: true,
  startDate: true,
  endDate: true,
  priceMinor: true,
} satisfies Prisma.EventTermSelect;

const toTermInfo = (
  term: Prisma.EventTermGetPayload<{ select: typeof termInfoSelect }>,
): EventTermInfo => ({
  id: term.id,
  label: term.label,
  startDate: fromDate(term.startDate),
  endDate: fromDate(term.endDate),
  priceMinor: term.priceMinor,
});

export type ChangeStatus = 'pending' | 'applied' | 'approved' | 'rejected';

/** A change as both sides read it. */
export type RegistrationChangeModel = {
  id: string;
  registrationId: string;
  status: ChangeStatus;
  kinds: ChangeKind[];
  createdAt: Date;
  decidedAt: Date | null;
  summary: ChangeSummary;
  /** Pending, and the registration changed after the proposal was made. */
  isStale: boolean;
  /** The organizer who made the change (F10-1); null for the participant's own. */
  author: { name: string } | null;
  registration: { firstName: string; lastName: string; email: string };
};

export type ChangePreview = { version: number; plan: ChangePlan };

/** What the organizer's edit form offers (F10-1), beside the registration detail. */
export type ChangeForm = {
  subject: ChangeSubject;
  /** Every term of the event, by start, with today's price. */
  availableTerms: EventTermInfo[];
};

export type PreviewOutcome =
  | { kind: 'preview'; preview: ChangePreview }
  | { kind: 'not_found' }
  | { kind: 'change_pending' }
  | { kind: 'invalid'; error: InvalidChangeError };

export type SubmitOutcome =
  | { kind: 'applied'; change: RegistrationChangeModel }
  | { kind: 'requested'; change: RegistrationChangeModel }
  | { kind: 'roommates_applied' }
  | { kind: 'roommate_stale' }
  | { kind: 'roommate_invalid'; message: string }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'change_pending' }
  | { kind: 'invalid'; error: InvalidChangeError }
  /** The need for approval differs from what the participant confirmed. */
  | { kind: 'approval_changed'; plan: ChangePlan }
  /** A confirmed place would be given up without the participant's consent. */
  | { kind: 'release_consent_required'; plan: ChangePlan };

export type DecisionOutcome =
  | { kind: 'decided'; change: RegistrationChangeModel }
  /** Decided before, the same way: nothing is done twice. */
  | { kind: 'already_decided'; change: RegistrationChangeModel }
  | { kind: 'conflict'; change: RegistrationChangeModel }
  /** The registration changed after the proposal was made. */
  | { kind: 'stale' }
  | { kind: 'not_found' }
  | { kind: 'invalid'; error: InvalidChangeError }
  /** A request filed without consent to give up a confirmed place; it can only be rejected. */
  | { kind: 'release_consent_required'; plan: ChangePlan };

const snapshotSelect = {
  id: true,
  eventId: true,
  version: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  ...needsSelect,
  gender: true,
  genderOther: true,
  answers: answersSelect,
  event: {
    select: {
      changeApprovalDays: true,
      questions: questionSelect,
      accommodationRules: {
        select: { hardAttribute: true, softAttributes: true },
      },
    },
  },
  terms: {
    orderBy: [{ term: { startDate: 'asc' } }, { termId: 'asc' }],
    select: {
      termId: true,
      status: true,
      priceMinor: true,
      term: { select: { label: true, startDate: true, endDate: true } },
    },
  },
  payments: { select: { amountMinor: true } },
  refunds: { select: { amountMinor: true } },
} satisfies Prisma.RegistrationSelect;

type Snapshot = Prisma.RegistrationGetPayload<{
  select: typeof snapshotSelect;
}>;

const changeSelect = {
  id: true,
  registrationId: true,
  status: true,
  proposal: true,
  summary: true,
  createdAt: true,
  decidedAt: true,
  registration: {
    select: { firstName: true, lastName: true, email: true, version: true },
  },
  author: { select: { name: true } },
} satisfies Prisma.RegistrationChangeSelect;

type ChangeRow = Prisma.RegistrationChangeGetPayload<{
  select: typeof changeSelect;
}>;

/** The proposal as stored: with the registration version it was made on. */
type StoredProposal = ChangeProposal & { baseVersion: number };

type StoredSummary = ChangeSummary & { kinds: ChangeKind[] };

const subjectOf = (row: Snapshot): ChangeSubject => ({
  firstName: row.firstName,
  lastName: row.lastName,
  phone: row.phone,
  needs: needsOf(row),
  gender: row.gender,
  genderOther: row.genderOther,
  ...formOf(row.event.questions, row.event.accommodationRules?.hardAttribute),
  answers: row.answers,
  paidMinor: netPaidMinor(row.payments, row.refunds),
  terms: row.terms.map((term) => ({
    termId: term.termId,
    label: term.term.label,
    startDate: fromDate(term.term.startDate),
    endDate: fromDate(term.term.endDate),
    priceMinor: term.priceMinor,
    status: term.status,
  })),
});

const roommatesOnlyPlan = (snapshot: Snapshot): ChangePlan => {
  const paidMinor = netPaidMinor(snapshot.payments, snapshot.refunds);
  const dueMinor = snapshot.terms
    .filter((term) => term.status === 'confirmed')
    .reduce((sum, term) => sum + term.priceMinor, 0);
  const money = { dueMinor, paidMinor, balanceMinor: dueMinor - paidMinor };
  return {
    kinds: ['roommates'],
    requiresApproval: false,
    moves: [],
    health: null,
    summary: {
      values: [],
      answers: [],
      needs: null,
      health: null,
      terms: [],
      original: money,
      proposed: money,
    },
  };
};

const toModel = (
  row: ChangeRow,
  live: ChangePlan | null = null,
): RegistrationChangeModel => {
  const stored = row.summary as unknown as StoredSummary;
  const proposal = row.proposal as unknown as StoredProposal;
  const summary = live?.summary ?? stored;
  return {
    id: row.id,
    registrationId: row.registrationId,
    status: row.status,
    kinds: live?.kinds ?? stored.kinds,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt,
    summary: {
      values: summary.values,
      answers: summary.answers ?? [],
      // Summaries stored before F63 have no needs.
      needs: summary.needs ?? null,
      health: summary.health ?? null,
      roommates: summary.roommates ?? null,
      terms: summary.terms,
      original: summary.original,
      proposed: summary.proposed,
    },
    isStale:
      row.status === 'pending' &&
      proposal.baseVersion !== row.registration.version,
    author: row.author ? { name: row.author.name } : null,
    registration: {
      firstName: row.registration.firstName,
      lastName: row.registration.lastName,
      email: row.registration.email,
    },
  };
};

const storedSummary = (
  plan: Pick<ChangePlan, 'kinds' | 'summary'>,
): Prisma.InputJsonValue =>
  JSON.parse(
    JSON.stringify({ kinds: plan.kinds, ...plan.summary }),
  ) as Prisma.InputJsonValue;

/**
 * The proposal as a change keeps it: without the health text, which is saved
 * at once and never waits in a request or stays in the history (#561).
 */
const storedProposal = (
  proposal: ChangeProposal,
  baseVersion: number,
): Prisma.InputJsonValue => {
  return JSON.parse(
    JSON.stringify({
      ...proposal,
      ...(proposal.needs ? { needs: changeNeedsOf(proposal.needs) } : {}),
      baseVersion,
    }),
  ) as Prisma.InputJsonValue;
};

/** Whether the change does nothing but change the health note. */
const changesOnlyHealth = (plan: ChangePlan): boolean =>
  plan.health !== null &&
  plan.summary.values.length === 0 &&
  (plan.summary.answers ?? []).length === 0 &&
  plan.summary.needs === null &&
  plan.summary.terms.length === 0;

/** The part of a change that waits for approval: everything but health. */
const withoutHealth = (plan: ChangePlan): ChangePlan => {
  const changesData =
    plan.summary.values.length > 0 ||
    (plan.summary.answers ?? []).length > 0 ||
    plan.summary.needs !== null;
  return {
    ...plan,
    kinds: changesData ? plan.kinds : plan.kinds.filter((k) => k !== 'data'),
    health: null,
    summary: { ...plan.summary, health: null },
  };
};

/** The health part of a change, applied at once: no term or amount changes. */
const healthOnly = (
  plan: ChangePlan,
): Pick<ChangePlan, 'kinds' | 'summary'> => ({
  kinds: ['data'],
  summary: {
    values: [],
    answers: [],
    needs: null,
    health: plan.summary.health,
    terms: [],
    original: plan.summary.original,
    proposed: plan.summary.original,
  },
});

/**
 * A change of answers holds the questions as they are until it commits: the
 * lock that saving the questions takes (#485). Taken right after the
 * registration and before the terms, the order the rule saves use too.
 */
async function lockQuestions(
  tx: Db,
  eventId: string,
  proposal: ChangeProposal,
): Promise<void> {
  if (proposal.answers?.length) await lockedRules(tx, eventId);
}

@Injectable()
export class RegistrationChangesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Reads ────────────────────────────────────────────────────────────────

  /** The participant's own changes of one registration, newest first. */
  async findOwn(
    accountId: string,
    registrationId: string,
  ): Promise<RegistrationChangeModel[] | null> {
    return this.findFor({
      id: registrationId,
      participantAccountId: accountId,
    });
  }

  /** Changes of a registration of the scope's event, newest first. */
  async findManaged(
    scope: EventScope,
    registrationId: string,
  ): Promise<RegistrationChangeModel[] | null> {
    return this.findFor({ id: registrationId, ...inScope(scope) });
  }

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
    return Promise.all(rows.map((row) => this.withLivePlan(this.prisma, row)));
  }

  private async findFor(
    where: Prisma.RegistrationWhereInput,
  ): Promise<RegistrationChangeModel[] | null> {
    const registration = await this.prisma.registration.findFirst({
      where,
      select: { id: true },
    });
    if (!registration) return null;
    const rows = await this.prisma.registrationChange.findMany({
      where: { registrationId: registration.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: changeSelect,
    });
    return Promise.all(rows.map((row) => this.withLivePlan(this.prisma, row)));
  }

  /** A waiting request is worked out against today's prices. */
  private async withLivePlan(
    db: Db,
    row: ChangeRow,
  ): Promise<RegistrationChangeModel> {
    if (row.status !== 'pending') return toModel(row);
    const snapshot = await db.registration.findUniqueOrThrow({
      where: { id: row.registrationId },
      select: snapshotSelect,
    });
    try {
      const plan = await this.plan(
        db,
        snapshot,
        row.proposal as unknown as ChangeProposal,
        new Date(),
        'request',
      );
      return toModel(row, plan);
    } catch (error) {
      if (error instanceof InvalidChangeError) return toModel(row);
      throw error;
    }
  }

  /** The organizer's edit form of a registration of the scope's event (F10-1). */
  async findChangeForm(
    scope: EventScope,
    registrationId: string,
  ): Promise<ChangeForm | null> {
    const snapshot = await this.prisma.registration.findFirst({
      where: { id: registrationId, ...inScope(scope) },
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

  // ─── Participant: preview, submit ─────────────────────────────────────────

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
    const isPending = await this.hasPending(this.prisma, registrationId);
    try {
      const plan = await this.plan(this.prisma, snapshot, proposal, new Date());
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
      const isPending = await this.hasPending(tx, registrationId);

      const hasOnlyRoommates =
        input.roommateRegistrationIds !== undefined &&
        input.proposal.firstName === undefined &&
        input.proposal.lastName === undefined &&
        input.proposal.phone === undefined &&
        input.proposal.gender === undefined &&
        input.proposal.genderOther === undefined &&
        input.proposal.needs === undefined &&
        (input.proposal.answers?.length ?? 0) === 0 &&
        (input.proposal.addedTermIds?.length ?? 0) === 0 &&
        input.proposal.cancelledTermIds.length === 0 &&
        input.proposal.moves.length === 0;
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
        await this.lockTerms(tx, snapshot, input.proposal);
        plan = await this.plan(tx, snapshot, input.proposal, now);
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
        const change = await this.saveHealth(tx, snapshot, plan, now, null);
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
            : (await this.saveHealth(tx, snapshot, plan, now, null),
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
      await this.apply(tx, snapshot, plan, now);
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

  // ─── Organizer: own change (F10-1) ────────────────────────────────────────

  /** What the organizer's change would do, without making it. */
  async previewManaged(
    scope: EventScope,
    registrationId: string,
    proposal: ChangeProposal,
  ): Promise<PreviewOutcome> {
    const snapshot = await this.prisma.registration.findFirst({
      where: { id: registrationId, ...inScope(scope) },
      select: snapshotSelect,
    });
    if (!snapshot) return { kind: 'not_found' };
    if (await this.hasPending(this.prisma, registrationId)) {
      return { kind: 'change_pending' };
    }
    try {
      const plan = await this.plan(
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
        where: { id: registrationId, ...inScope(scope) },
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
      if (await this.hasPending(tx, registrationId)) {
        return { kind: 'change_pending' };
      }

      const roommatesOnly =
        input.roommateRegistrationIds !== undefined &&
        input.proposal.firstName === undefined &&
        input.proposal.lastName === undefined &&
        input.proposal.phone === undefined &&
        input.proposal.gender === undefined &&
        input.proposal.genderOther === undefined &&
        input.proposal.needs === undefined &&
        (input.proposal.answers?.length ?? 0) === 0 &&
        (input.proposal.addedTermIds?.length ?? 0) === 0 &&
        input.proposal.cancelledTermIds.length === 0 &&
        input.proposal.moves.length === 0;
      let plan: ChangePlan;
      if (roommatesOnly) {
        plan = roommatesOnlyPlan(snapshot);
      } else {
        try {
          await this.lockTerms(tx, snapshot, input.proposal);
          plan = await this.plan(
            tx,
            snapshot,
            input.proposal,
            now,
            'organizer',
          );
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

      if (!roommatesOnly) await this.apply(tx, snapshot, plan, now);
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

  // ─── Organizer: decide ────────────────────────────────────────────────────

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
          await this.lockTerms(tx, snapshot, proposal);
          // Approved as filed: a question added since is asked for later.
          plan = await this.plan(tx, snapshot, proposal, now, 'request');
        } catch (error) {
          return invalid(error);
        }
        // A request filed before S3-01 never asked to give up a confirmed place.
        if (plan.moves.some((move) => needsConsent(move))) {
          return { kind: 'release_consent_required', plan };
        }
        await this.apply(tx, snapshot, plan, now);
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

  // ─── Shared ───────────────────────────────────────────────────────────────

  private async hasPending(db: Db, registrationId: string): Promise<boolean> {
    const pending = await db.registrationChange.count({
      where: { registrationId, status: 'pending' },
    });
    return pending > 0;
  }

  /**
   * Saves the health note of a change at once and records it with its kind
   * only, never the text (#561). A waiting request made on the registration
   * as it was moves on to the new version: it never holds health, so the
   * note cannot be undone by approving it, and its approval stays possible.
   * A form opened before still finds the registration changed.
   */
  private async saveHealth(
    tx: Db,
    snapshot: Snapshot,
    plan: ChangePlan,
    now: Date,
    authorId: string | null,
  ): Promise<RegistrationChangeModel> {
    await tx.registration.update({
      where: { id: snapshot.id },
      data: { health: plan.health as string, version: { increment: 1 } },
    });
    await tx.$executeRaw`
      UPDATE "registration_change"
      SET "proposal" = jsonb_set("proposal", '{baseVersion}', to_jsonb(${snapshot.version + 1}::int))
      WHERE "registrationId" = ${snapshot.id}::uuid
        AND "status" = 'pending'
        AND ("proposal"->>'baseVersion')::int = ${snapshot.version}`;
    const row = await tx.registrationChange.create({
      data: {
        registrationId: snapshot.id,
        eventId: snapshot.eventId,
        status: 'applied',
        decidedAt: now,
        authorId,
        proposal: storedProposal(
          { moves: [], cancelledTermIds: [] },
          snapshot.version,
        ),
        summary: storedSummary(healthOnly(plan)),
      },
      select: changeSelect,
    });
    return toModel(row);
  }

  /** Terms the change reads or writes, in id order. */
  private async lockTerms(
    tx: Db,
    snapshot: Snapshot,
    proposal: ChangeProposal,
  ): Promise<void> {
    const ids = [
      ...new Set([
        ...snapshot.terms.map((term) => term.termId),
        ...proposal.moves.map((move) => move.toTermId),
        ...(proposal.addedTermIds ?? []),
      ]),
    ];
    await tx.$queryRaw`
      SELECT "id" FROM "event_term"
      WHERE "eventId" = ${snapshot.eventId}::uuid
        AND "id" = ANY(${ids}::uuid[])
      ORDER BY "id" FOR UPDATE`;
  }

  private async plan(
    db: Db,
    snapshot: Snapshot,
    proposal: ChangeProposal,
    now: Date,
    mode: ChangeMode = 'participant',
  ): Promise<ChangePlan> {
    const targets = await db.eventTerm.findMany({
      where: {
        eventId: snapshot.eventId,
        id: {
          in: [
            ...proposal.moves.map((move) => move.toTermId),
            ...(proposal.addedTermIds ?? []),
          ],
        },
      },
      select: termInfoSelect,
    });
    const eventTerms = new Map<string, EventTermInfo>(
      targets.map((term) => [term.id, toTermInfo(term)]),
    );
    return planChange(
      subjectOf(snapshot),
      proposal,
      eventTerms,
      snapshot.event.changeApprovalDays,
      now,
      mode,
    );
  }

  private async apply(
    tx: Db,
    snapshot: Snapshot,
    plan: ChangePlan,
    now: Date,
  ): Promise<void> {
    let hasDroppedRoom = false;
    for (const row of plan.summary.terms) {
      if (row.original === row.proposed || row.proposed === null) continue;
      if (row.original === 'confirmed') {
        // Leaving the confirmed participation gives up the room too (F14-2):
        // a later confirmation must not bring back an unchecked placement.
        const dropped = await tx.roomPlacement.deleteMany({
          where: { registrationId: snapshot.id, termId: row.termId },
        });
        if (dropped.count > 0) hasDroppedRoom = true;
      }
      if (row.proposed === 'cancelled') {
        await tx.registrationTerm.update({
          where: {
            registrationId_termId: {
              registrationId: snapshot.id,
              termId: row.termId,
            },
          },
          data: { status: 'cancelled', decidedAt: now },
        });
      } else {
        // New interest in the term (added, moved to or re-added) waits from
        // now, behind everyone already queued there; a term that stays
        // selected keeps its moment (F10-1).
        const isNewInterest =
          row.original === null || row.original === 'cancelled';
        const data = {
          status: row.proposed,
          priceMinor: row.priceMinor,
          decidedAt: now,
          ...(isNewInterest ? { queuedAt: now } : {}),
        };
        if (isNewInterest) await leaveStoredOrder(tx, row.termId, snapshot.id);
        await tx.registrationTerm.upsert({
          where: {
            registrationId_termId: {
              registrationId: snapshot.id,
              termId: row.termId,
            },
          },
          create: {
            registrationId: snapshot.id,
            eventId: snapshot.eventId,
            termId: row.termId,
            ...data,
            queuedAt: now,
          },
          update: data,
        });
      }
    }
    // A change never confirms a term (S3-01), so nothing new becomes due.
    const fields = changedFields(plan.summary);
    await tx.registration.update({
      where: { id: snapshot.id },
      data: {
        ...fields,
        ...(plan.health === null ? {} : { health: plan.health }),
        version: { increment: 1 },
      },
    });
    if (fields.gender !== undefined)
      await answerChanged(tx, snapshot.id, GENDER_ATTRIBUTE);
    // The answers to the event's questions (#485), and the determinations
    // made on the answers that changed.
    const answerChanges = plan.summary.answers ?? [];
    for (const change of answerChanges) {
      if (change.proposed)
        await tx.registrationAnswer.upsert({
          where: {
            registrationId_questionId: {
              registrationId: snapshot.id,
              questionId: change.questionId,
            },
          },
          create: {
            registrationId: snapshot.id,
            eventId: snapshot.eventId,
            questionId: change.questionId,
            optionId: change.proposed.optionId,
          },
          update: { optionId: change.proposed.optionId, answeredAt: now },
        });
      else
        await tx.registrationAnswer.deleteMany({
          where: { registrationId: snapshot.id, questionId: change.questionId },
        });
      await answerChanged(tx, snapshot.id, change.questionId);
    }
    // Only an answer the accommodation rules read is an input of a proposal.
    const rules = snapshot.event.accommodationRules;
    const changesRuledAnswer = answerChanges.some(
      (change) =>
        change.questionId === rules?.hardAttribute ||
        (rules?.softAttributes ?? []).includes(change.questionId),
    );
    // The participation or the answer changed in every term it touched.
    await termInputsChanged(tx, snapshot.eventId, [
      ...new Set([
        ...snapshot.terms.map((term) => term.termId),
        ...plan.summary.terms.map((term) => term.termId),
      ]),
    ]);
    // Room proposals change where a confirmed participation came or went, and
    // with a new answer wherever the person is confirmed (spec §7.1).
    const layout = plan.summary.terms
      .filter(
        (row) =>
          row.proposed !== null &&
          row.original !== row.proposed &&
          (row.original === 'confirmed' || row.proposed === 'confirmed'),
      )
      .map((row) => row.termId);
    // A dropped room is a placement in another term of the person (§7.1).
    if (fields.gender !== undefined || hasDroppedRoom || changesRuledAnswer) {
      layout.push(...(await confirmedTermsOf(tx, snapshot.id)));
    }
    await termLayoutChanged(tx, snapshot.eventId, [...new Set(layout)]);
  }
}

/**
 * A person re-added to a term does not get back a manual position (F39-1)
 * from before they left it: they queue again by their new moment (F10-1).
 */
async function leaveStoredOrder(
  tx: Db,
  termId: string,
  registrationId: string,
): Promise<void> {
  await tx.$executeRaw`
    UPDATE "accommodation_term_order"
    SET "registrationIds" = array_remove("registrationIds", ${registrationId}::uuid),
        "updatedAt" = now()
    WHERE "termId" = ${termId}::uuid
      AND ${registrationId}::uuid = ANY("registrationIds")`;
}

const needsConsent = (move: {
  requiresReleaseConsent: boolean;
  acceptRelease: boolean;
}): boolean => move.requiresReleaseConsent && !move.acceptRelease;

const invalid = (
  error: unknown,
): { kind: 'invalid'; error: InvalidChangeError } => {
  if (error instanceof InvalidChangeError) return { kind: 'invalid', error };
  throw error;
};

const inScope = (scope: EventScope): Prisma.RegistrationWhereInput => ({
  eventId: scope.eventId,
  organizationId: scope.organizationId,
  event: { organization: { ownerId: scope.ownerId } },
});
