import { requiresApproval } from '@/modules/events/domain/change-approval';
import { Gender, genderOtherFits } from '@/modules/registrations/domain/gender';
import {
  Answer,
  ANSWER_MESSAGES,
  missingRequired,
  Question,
  questionsVersion,
} from '@/modules/registrations/domain/questions';
import {
  amountDueMinor,
  ParticipationStatus,
  RegistrationTermResult,
} from '@/modules/registrations/domain/registration';
import {
  clearsTransport,
  normalizeNeeds,
  RegistrationNeeds,
  sameNeeds,
} from '@/modules/registrations/domain/registration-needs';
import { Roommate } from '@/modules/registrations/domain/roommate-wish';
import { TermCapacity } from '@/modules/rooms/domain/room';

/** Contact fields a participant may change; the e-mail is the identity (F35-2a). */
const TEXT_FIELDS = ['firstName', 'lastName', 'phone'] as const;
type TextField = (typeof TEXT_FIELDS)[number];

/**
 * The data a participant may change: the contact fields and the gender
 * answer with its own words for "Jiná odpověď" (F64).
 */
export const CHANGEABLE_FIELDS = [
  ...TEXT_FIELDS,
  'gender',
  'genderOther',
] as const;
export type ChangeableField = (typeof CHANGEABLE_FIELDS)[number];

export type TermMove = {
  fromTermId: string;
  toTermId: string;
  /** Consent to give up the confirmed place of `fromTermId`; the new term waits for the organizer. */
  acceptRelease: boolean;
};

/** What a participant proposes; a missing field stays as it is. */
export type ChangeProposal = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  /**
   * Transport, diet and health as a whole (F63); "" or empty clears a part.
   * Health left out stays as it is: a stored proposal never holds its text.
   */
  needs?: ProposedNeeds;
  /** Null clears the answer back to "not answered" (F64). */
  gender?: Gender | null;
  /**
   * The own words for `other`; null removes them. Another answer drops them
   * without being asked.
   */
  genderOther?: string | null;
  moves: TermMove[];
  cancelledTermIds: string[];
  /**
   * Terms of the event added next to the current ones (F35-2c); left out is
   * none. An added term starts `pending` and is evaluated like a moved-to one (S3-01).
   */
  addedTermIds?: string[];
  /**
   * Answers to the event's questions (#485); a question left out keeps its
   * answer, null removes one.
   */
  answers?: { questionId: string; optionId: string | null }[];
  /**
   * The questions version Úprava přihlášky showed (#485); checked on the
   * participant's own preview and submit, another one is `questions_changed`.
   */
  questionsVersion?: string;
};

/** A changed answer to a question of the event, by labels (#485). */
export type AnswerChange = {
  questionId: string;
  question: string;
  original: { optionId: string; label: string } | null;
  proposed: { optionId: string; label: string } | null;
};

export type ChangeKind =
  'data' | 'move' | 'add_terms' | 'cancel_terms' | 'cancel_all' | 'roommates';

/** Original and proposed roommate wishes, retained in the registration history. */
export type RoommateWishChange = { original: Roommate[]; proposed: Roommate[] };

export type ChangedValue =
  | { field: TextField; original: string; proposed: string }
  /** Null is "not answered". */
  | { field: 'gender'; original: Gender | null; proposed: Gender | null }
  /** Null is no own words. */
  | { field: 'genderOther'; original: string | null; proposed: string | null };

/** A term the change touches; null where it is not part of the registration. */
export type PlannedTerm = {
  termId: string;
  label: string;
  startDate: string;
  endDate: string;
  priceMinor: number;
  original: ParticipationStatus | null;
  proposed: ParticipationStatus | null;
};

export type Money = {
  /** Σ confirmed terms. */
  dueMinor: number;
  paidMinor: number;
  /** Due − paid: positive a debt, negative an overpayment. */
  balanceMinor: number;
};

/** Transport and diet: the needs a change compares and keeps in its history. */
export type ChangeNeeds = Omit<RegistrationNeeds, 'health'>;

/** The needs a proposal sends; without `health` the health text stays. */
export type ProposedNeeds = ChangeNeeds & { health?: string };

/** The needs before and after, without health; they change as one block (F63). */
export type NeedsChange = {
  original: ChangeNeeds;
  proposed: ChangeNeeds;
};

/**
 * How the health text changed. The history keeps only this, never the text:
 * a cleared note is gone from the registration and from every change (#561).
 */
export type HealthChange = 'added' | 'changed' | 'cleared';

/** Transport and diet of the needs, field by field, so no health text can pass. */
export const changeNeedsOf = (needs: ProposedNeeds): ChangeNeeds => ({
  transportThere: needs.transportThere,
  transportThereNote: needs.transportThereNote,
  transportBack: needs.transportBack,
  transportBackNote: needs.transportBackNote,
  hasNoDietRestriction: needs.hasNoDietRestriction,
  diet: [...needs.diet],
  dietNote: needs.dietNote,
});

const healthChangeOf = (
  original: string,
  proposed: string,
): HealthChange | null =>
  original === proposed
    ? null
    : !original
      ? 'added'
      : !proposed
        ? 'cleared'
        : 'changed';

export type ChangeSummary = {
  values: ChangedValue[];
  /** Null unless this change also edited the registration's roommate wishes. */
  roommates?: RoommateWishChange | null;
  /** Absent in summaries stored before questions existed. */
  answers?: AnswerChange[];
  /** Null when transport and diet stay as they are. */
  needs: NeedsChange | null;
  /** Null when the health text stays; absent in summaries stored before #561. */
  health?: HealthChange | null;
  terms: PlannedTerm[];
  original: Money;
  proposed: Money;
};

export type PlannedMove = TermMove & {
  /** Always `pending`: the organizer decides the new term (S3-01). */
  resultStatus: ParticipationStatus;
  /** A confirmed place is given up for a term that is not decided yet. */
  requiresReleaseConsent: boolean;
};

export type ChangePlan = {
  kinds: ChangeKind[];
  summary: ChangeSummary;
  moves: PlannedMove[];
  /** Whether the rest of the change waits for the organizer; health never does. */
  requiresApproval: boolean;
  /**
   * The new health text, saved at once whether or not the rest waits for
   * approval; null when it stays. Never stored with the change (#561).
   */
  health: string | null;
};

/**
 * Who files the change. `participant`: own change, approval by the event's
 * rules. `organizer`: made at once without approval or the self-service
 * deadline, and may add a term to a registration whose terms are all
 * cancelled (F10-1). `request`: a waiting participant's request re-planned
 * under the questions of its day.
 */
export type ChangeMode = 'participant' | 'organizer' | 'request';

export type ChangeErrorCode =
  | 'no_change'
  | 'registration_cancelled'
  | 'term_not_active'
  | 'term_unknown'
  | 'term_conflict'
  | 'gender_other_mismatch'
  | 'questions_changed'
  | 'answer_required'
  | 'gender_required'
  | 'transport_required';

const MESSAGES: Record<ChangeErrorCode, string> = {
  no_change: 'Nic se nezměnilo.',
  registration_cancelled: 'Přihláška je odhlášená.',
  term_not_active: 'Termín není součástí přihlášky.',
  term_unknown: 'Termín nepatří k této akci.',
  term_conflict: 'Termíny změny si odporují.',
  gender_other_mismatch: 'Vlastní odpověď lze uvést jen u „Jiná odpověď“.',
  questions_changed: ANSWER_MESSAGES.questions_changed,
  answer_required:
    'Odpovězte na povinné otázky přihlášky. Bez odpovědi nelze přidat ani nahradit termín.',
  gender_required: ANSWER_MESSAGES.gender_required,
  transport_required: 'Dopravu tam i zpět lze změnit, ale ne zrušit.',
};

export class InvalidChangeError extends Error {
  constructor(public readonly code: ChangeErrorCode) {
    super(MESSAGES[code]);
  }
}

/** The registration as the change sees it. */
export type ChangeSubject = {
  firstName: string;
  lastName: string;
  phone: string;
  needs: RegistrationNeeds;
  gender: Gender | null;
  genderOther: string | null;
  terms: RegistrationTermResult[];
  paidMinor: number;
  /** The event's questions in form order and the answers to them (#485). */
  questions: Question[];
  answers: Answer[];
  /** Rooms are split by gender, so it needs an answer ("undisclosed" counts). */
  isGenderRequired: boolean;
};

/** A term of the event with its current price. */
export type EventTermInfo = Pick<
  TermCapacity,
  'id' | 'label' | 'startDate' | 'endDate'
> & { priceMinor: number };

const money = (
  terms: Pick<RegistrationTermResult, 'status' | 'priceMinor'>[],
  paidMinor: number,
): Money => {
  const dueMinor = amountDueMinor(terms);
  return { dueMinor, paidMinor, balanceMinor: dueMinor - paidMinor };
};

/** How strictly the answers are checked; a waiting request checks neither (#485). */
type AnswerRules = {
  /** The questions shown must still be the event's (`questions_changed`). */
  checksVersion: boolean;
  /**
   * Every required question and the gender for accommodation end up
   * answered: the terms added or moved to are evaluated by them (F10-1).
   */
  requiresComplete: boolean;
};

/**
 * The answers a proposal changes, against the questions as they are now: an
 * unknown question or option means the form changed (#485). A required answer
 * is never cleared; one still missing is needed only by `requiresComplete`,
 * so a data correction or a cancellation is saved without it (F10-1).
 */
function planAnswers(
  subject: ChangeSubject,
  proposal: ChangeProposal,
  rules: AnswerRules,
): AnswerChange[] {
  if (
    rules.checksVersion &&
    proposal.questionsVersion !== undefined &&
    proposal.questionsVersion !==
      questionsVersion({
        questions: subject.questions,
        isGenderRequired: subject.isGenderRequired,
      })
  )
    throw new InvalidChangeError('questions_changed');
  const proposed = proposal.answers ?? [];
  const ids = proposed.map((answer) => answer.questionId);
  if (new Set(ids).size !== ids.length)
    throw new InvalidChangeError('questions_changed');
  const after = new Map(
    subject.answers.map((answer) => [answer.questionId, answer.optionId]),
  );
  const changes: AnswerChange[] = [];
  for (const answer of proposed) {
    const question = subject.questions.find((q) => q.id === answer.questionId);
    if (!question) throw new InvalidChangeError('questions_changed');
    const option =
      answer.optionId === null
        ? null
        : question.options.find((o) => o.id === answer.optionId);
    if (option === undefined) throw new InvalidChangeError('questions_changed');
    const before = after.get(question.id) ?? null;
    if ((option?.id ?? null) === before) continue;
    if (rules.checksVersion && question.isRequired && option === null)
      throw new InvalidChangeError('answer_required');
    const original = question.options.find((o) => o.id === before);
    changes.push({
      questionId: question.id,
      question: question.label,
      original: original
        ? { optionId: original.id, label: original.label }
        : null,
      proposed: option ? { optionId: option.id, label: option.label } : null,
    });
    if (option) after.set(question.id, option.id);
    else after.delete(question.id);
  }
  const finalAnswers = [...after].map(([questionId, optionId]) => ({
    questionId,
    optionId,
  }));
  if (
    rules.requiresComplete &&
    missingRequired(subject.questions, finalAnswers).length > 0
  )
    throw new InvalidChangeError('answer_required');
  const finalGender =
    proposal.gender !== undefined ? proposal.gender : subject.gender;
  const clearsGender = subject.gender !== null && finalGender === null;
  if (
    subject.isGenderRequired &&
    finalGender === null &&
    (rules.requiresComplete || (rules.checksVersion && clearsGender))
  )
    throw new InvalidChangeError('gender_required');
  return changes;
}

/**
 * Works out a proposal against the registration and the event's terms: what
 * changes, what each term ends as, and whether the organizer must approve
 * (affected terms by kind of change, F35-2a). A moved-to or added term waits
 * for the organizer's decision (S3-01), whatever its capacity, and is never
 * confirmed by the change itself. Pure.
 */
export const planChange = (
  subject: ChangeSubject,
  proposal: ChangeProposal,
  eventTerms: ReadonlyMap<string, EventTermInfo>,
  approvalDays: number | null,
  now: Date,
  mode: ChangeMode = 'participant',
): ChangePlan => {
  // A waiting request was filed under the questions of its day (#485).
  const checksAnswers = mode !== 'request';
  const own = new Map(subject.terms.map((term) => [term.termId, term]));
  const active = subject.terms.filter((term) => term.status !== 'cancelled');
  // The organizer corrects the data of a fully cancelled registration or
  // brings it back by adding a term (F10-1); its terms stay cancelled
  // otherwise. The participant cannot change it.
  if (active.length === 0 && mode !== 'organizer')
    throw new InvalidChangeError('registration_cancelled');
  const isActive = (termId: string): boolean =>
    active.some((term) => term.termId === termId);

  const cancelled = new Set(proposal.cancelledTermIds);
  const fromIds = proposal.moves.map((move) => move.fromTermId);
  const toIds = proposal.moves.map((move) => move.toTermId);
  const addedIds = proposal.addedTermIds ?? [];
  if (
    cancelled.size !== proposal.cancelledTermIds.length ||
    new Set(fromIds).size !== fromIds.length ||
    new Set(toIds).size !== toIds.length ||
    new Set(addedIds).size !== addedIds.length ||
    addedIds.some((id) => toIds.includes(id)) ||
    fromIds.some((id) => cancelled.has(id))
  ) {
    throw new InvalidChangeError('term_conflict');
  }
  if (![...cancelled, ...fromIds].every(isActive)) {
    throw new InvalidChangeError('term_not_active');
  }
  for (const toId of [...toIds, ...addedIds]) {
    if (!eventTerms.has(toId)) throw new InvalidChangeError('term_unknown');
    if (isActive(toId)) throw new InvalidChangeError('term_conflict');
  }

  const values: ChangedValue[] = [];
  for (const field of TEXT_FIELDS) {
    const proposed = proposal[field];
    if (proposed !== undefined && proposed !== subject[field]) {
      values.push({ field, original: subject[field], proposed });
    }
  }
  const gender =
    proposal.gender !== undefined ? proposal.gender : subject.gender;
  if (gender !== subject.gender) {
    values.push({
      field: 'gender',
      original: subject.gender,
      proposed: gender,
    });
  }
  const proposedOther =
    proposal.genderOther !== undefined
      ? proposal.genderOther
      : subject.genderOther;
  if (proposal.genderOther != null && !genderOtherFits(gender, proposedOther)) {
    throw new InvalidChangeError('gender_other_mismatch');
  }
  const genderOther = gender === 'other' ? proposedOther : null;
  if (genderOther !== subject.genderOther) {
    values.push({
      field: 'genderOther',
      original: subject.genderOther,
      proposed: genderOther,
    });
  }
  // A term added or moved to is evaluated by the answers, so they are
  // complete first; a data correction or a cancellation needs no unrelated
  // missing answer (F10-1, #485).
  const answerChanges = planAnswers(subject, proposal, {
    checksVersion: checksAnswers,
    requiresComplete:
      checksAnswers && proposal.moves.length + addedIds.length > 0,
  });
  // Health is compared on its own: it is saved at once and kept out of the
  // history, while transport and diet follow the rest of the change (#561).
  const current = changeNeedsOf(subject.needs);
  const proposedNeeds =
    proposal.needs === undefined
      ? undefined
      : changeNeedsOf(normalizeNeeds({ ...proposal.needs, health: '' }));
  const needs: NeedsChange | null =
    proposedNeeds !== undefined &&
    !sameNeeds({ ...current, health: '' }, { ...proposedNeeds, health: '' })
      ? { original: current, proposed: proposedNeeds }
      : null;
  if (needs && clearsTransport(needs.original, needs.proposed))
    throw new InvalidChangeError('transport_required');
  const proposedHealth = proposal.needs?.health?.trim();
  const health =
    proposedHealth === undefined
      ? null
      : healthChangeOf(subject.needs.health, proposedHealth);
  // Names, phone, gender, answers, transport and diet belong to the whole
  // registration and wait for approval like the terms do.
  const changesData =
    values.length > 0 || needs !== null || answerChanges.length > 0;
  if (
    !changesData &&
    health === null &&
    cancelled.size + proposal.moves.length + addedIds.length === 0
  ) {
    throw new InvalidChangeError('no_change');
  }

  const moves: PlannedMove[] = proposal.moves.map((move) => {
    const from = own.get(move.fromTermId) as RegistrationTermResult;
    return {
      ...move,
      resultStatus: 'pending',
      requiresReleaseConsent: from.status === 'confirmed',
    };
  });

  // Row per touched term; every active term when the data changes (it is a
  // change of the whole registration).
  const planned = new Map<string, PlannedTerm>();
  const rowOf = (term: RegistrationTermResult): PlannedTerm => ({
    termId: term.termId,
    label: term.label,
    startDate: term.startDate,
    endDate: term.endDate,
    priceMinor: term.priceMinor,
    original: term.status,
    proposed: term.status,
  });
  const touch = (termId: string): PlannedTerm => {
    const existing = planned.get(termId);
    if (existing) return existing;
    const term = own.get(termId);
    const row: PlannedTerm = term
      ? rowOf(term)
      : (() => {
          const info = eventTerms.get(termId) as EventTermInfo;
          return {
            termId,
            label: info.label,
            startDate: info.startDate,
            endDate: info.endDate,
            priceMinor: info.priceMinor,
            original: null,
            proposed: null,
          };
        })();
    planned.set(termId, row);
    return row;
  };
  if (changesData) for (const term of active) touch(term.termId);
  for (const termId of cancelled) touch(termId).proposed = 'cancelled';
  for (const move of moves) {
    touch(move.fromTermId).proposed = 'cancelled';
    const target = touch(move.toTermId);
    const info = eventTerms.get(move.toTermId) as EventTermInfo;
    // A term released earlier comes back at today's price.
    target.priceMinor = info.priceMinor;
    target.proposed = move.resultStatus;
  }
  for (const termId of addedIds) {
    const target = touch(termId);
    // A term released earlier comes back at today's price.
    target.priceMinor = (eventTerms.get(termId) as EventTermInfo).priceMinor;
    target.proposed = 'pending';
  }

  const after = [...subject.terms.filter((t) => !planned.has(t.termId))];
  for (const row of planned.values()) {
    if (row.proposed !== null) {
      after.push({
        ...(own.get(row.termId) ?? row),
        status: row.proposed,
      } as RegistrationTermResult);
    }
  }

  const affected = [
    ...(changesData ? active : []),
    ...[...cancelled].map((id) => own.get(id) as RegistrationTermResult),
    ...moves.flatMap((move) => [
      own.get(move.fromTermId) as RegistrationTermResult,
      eventTerms.get(move.toTermId) as EventTermInfo,
    ]),
    ...addedIds.map((id) => eventTerms.get(id) as EventTermInfo),
  ];

  const releasedAll = after.every((term) => term.status === 'cancelled');
  const kinds: ChangeKind[] = [];
  if (changesData || health !== null) kinds.push('data');
  if (moves.length > 0) kinds.push('move');
  if (addedIds.length > 0) kinds.push('add_terms');
  if (cancelled.size > 0)
    kinds.push(releasedAll ? 'cancel_all' : 'cancel_terms');

  return {
    kinds,
    moves,
    requiresApproval:
      mode !== 'organizer' && requiresApproval(approvalDays, affected, now),
    health: health === null ? null : (proposedHealth as string),
    summary: {
      values,
      answers: answerChanges,
      needs,
      health,
      terms: [...planned.values()].sort(
        (a, b) =>
          a.startDate.localeCompare(b.startDate) ||
          a.termId.localeCompare(b.termId),
      ),
      original: money(subject.terms, subject.paidMinor),
      proposed: money(after, subject.paidMinor),
    },
  };
};

export type ChangedFields = Partial<Pick<ChangeSubject, ChangeableField>> &
  Partial<RegistrationNeeds>;

/** The names, phone, gender answer and needs after the change; used when applying it. */
export const changedFields = (
  summary: Pick<ChangeSummary, 'values' | 'needs'>,
): ChangedFields => ({
  ...(Object.fromEntries(
    summary.values.map((value) => [value.field, value.proposed]),
  ) as Partial<Pick<ChangeSubject, ChangeableField>>),
  ...summary.needs?.proposed,
});
