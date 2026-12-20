import { Prisma } from '@/generated/prisma/client';
import { answersSelect } from '@/modules/accommodation/domain/attributes';
import { fromDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import { formOf } from '@/modules/registrations/domain/questions';
import {
  ChangeKind,
  changeNeedsOf,
  ChangePlan,
  ChangeProposal,
  ChangeSubject,
  ChangeSummary,
  EventTermInfo,
  InvalidChangeError,
} from '@/modules/registrations/domain/registration-change';
import {
  needsOf,
  needsSelect,
} from '@/modules/registrations/domain/registration-needs';
import { questionSelect } from '@/modules/registrations/repositories/registration-questions.repository';

// What every flow of a registration change shares: the stored shapes, the
// selects and the pure mappers between them (F35-2a, F10-1).

export type Db = Prisma.TransactionClient;

export const termOrder = [
  { startDate: 'asc' },
  { id: 'asc' },
] satisfies Prisma.EventTermOrderByWithRelationInput[];

export const termInfoSelect = {
  id: true,
  label: true,
  startDate: true,
  endDate: true,
  priceMinor: true,
} satisfies Prisma.EventTermSelect;

export const toTermInfo = (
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

export const snapshotSelect = {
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
} satisfies Prisma.RegistrationSelect;

export type Snapshot = Prisma.RegistrationGetPayload<{
  select: typeof snapshotSelect;
}>;

export const changeSelect = {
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

export type ChangeRow = Prisma.RegistrationChangeGetPayload<{
  select: typeof changeSelect;
}>;

/** The proposal as stored: with the registration version it was made on. */
export type StoredProposal = ChangeProposal & { baseVersion: number };

export type StoredSummary = ChangeSummary & { kinds: ChangeKind[] };

export const subjectOf = (row: Snapshot): ChangeSubject => ({
  firstName: row.firstName,
  lastName: row.lastName,
  phone: row.phone,
  needs: needsOf(row),
  gender: row.gender,
  genderOther: row.genderOther,
  ...formOf(row.event.questions, row.event.accommodationRules?.hardAttribute),
  answers: row.answers,
  paidMinor: row.payments.reduce((sum, p) => sum + p.amountMinor, 0),
  terms: row.terms.map((term) => ({
    termId: term.termId,
    label: term.term.label,
    startDate: fromDate(term.term.startDate),
    endDate: fromDate(term.term.endDate),
    priceMinor: term.priceMinor,
    status: term.status,
  })),
});

export const roommatesOnlyPlan = (snapshot: Snapshot): ChangePlan => {
  const paidMinor = snapshot.payments.reduce(
    (sum, payment) => sum + payment.amountMinor,
    0,
  );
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

export const toModel = (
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

export const storedSummary = (
  plan: Pick<ChangePlan, 'kinds' | 'summary'>,
): Prisma.InputJsonValue =>
  JSON.parse(
    JSON.stringify({ kinds: plan.kinds, ...plan.summary }),
  ) as Prisma.InputJsonValue;

/**
 * The proposal as a change keeps it: without the health text, which is saved
 * at once and never waits in a request or stays in the history (#561).
 */
export const storedProposal = (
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
export const changesOnlyHealth = (plan: ChangePlan): boolean =>
  plan.health !== null &&
  plan.summary.values.length === 0 &&
  (plan.summary.answers ?? []).length === 0 &&
  plan.summary.needs === null &&
  plan.summary.terms.length === 0;

/** The part of a change that waits for approval: everything but health. */
export const withoutHealth = (plan: ChangePlan): ChangePlan => {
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
export const healthOnly = (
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

export const needsConsent = (move: {
  requiresReleaseConsent: boolean;
  acceptRelease: boolean;
}): boolean => move.requiresReleaseConsent && !move.acceptRelease;

export const invalid = (
  error: unknown,
): { kind: 'invalid'; error: InvalidChangeError } => {
  if (error instanceof InvalidChangeError) return { kind: 'invalid', error };
  throw error;
};

export const inScope = (scope: EventScope): Prisma.RegistrationWhereInput => ({
  eventId: scope.eventId,
  organizationId: scope.organizationId,
  event: { organization: { ownerId: scope.ownerId } },
});

/** Whether a proposal changes nothing but the roommate wishes. */
export const isRoommatesOnly = (
  proposal: ChangeProposal,
  roommateRegistrationIds: readonly string[] | undefined,
): boolean =>
  roommateRegistrationIds !== undefined &&
  proposal.firstName === undefined &&
  proposal.lastName === undefined &&
  proposal.phone === undefined &&
  proposal.gender === undefined &&
  proposal.genderOther === undefined &&
  proposal.needs === undefined &&
  (proposal.answers?.length ?? 0) === 0 &&
  (proposal.addedTermIds?.length ?? 0) === 0 &&
  proposal.cancelledTermIds.length === 0 &&
  proposal.moves.length === 0;
