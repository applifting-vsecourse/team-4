import {
  type ParticipationState,
  type ProposalResult,
  type ReasonCode,
} from "@/features/accommodation/lib/proposal"

// The term evaluation as its components show it, worded from the API by
// `evaluationView`.

export type EvaluationTerm = {
  id: string
  label: string
  /** Already formatted, e.g. "4.–11. 7. 2027". */
  dates: string
}

/** One unconfirmed person in the term order (spec v4 §1, §6). */
export type OrderPerson = {
  id: string
  /** Position in the order of the whole term, 1 = highest priority. */
  position: number
  name: string
  /** Already formatted, e.g. "12. 3. 2027 18:41". */
  queuedAt: string
  /** The participant's own answer to the hard attribute, e.g. "Nechci uvést". */
  answer: string
  /** The organizer's determination of the effective value (spec v4 §4), e.g. "Žena". */
  determinedAs?: string
  /** The queue of the effective value; null when it needs a manual determination. */
  queueId: string | null
  state: ParticipationState
  /** Missing without a valid proposal (conflict, never evaluated). */
  result?: ProposalResult
  reason?: ReasonCode
  /** An organizer moved the person in the order. */
  isMovedByHand?: boolean
}

export type EvaluationConflict = {
  /** The violated hard constraint, already worded. */
  constraint: string
  /** The confirmed participants the constraint concerns. */
  confirmed: string[]
}

/** What the organizer may do with one person of the order. */
export type PersonDecisions = {
  onConfirm?: (person: OrderPerson) => void
  onWaitlist?: (person: OrderPerson) => void
  /** Spec v4 §4; offered to someone needing or having a determination. */
  onDetermine?: (person: OrderPerson) => void
  onMove?: (person: OrderPerson) => void
  /** Whether the person can be placed next to someone of the queue; all can without it. */
  canMove?: (person: OrderPerson) => boolean
}

export const hasDecisions = ({
  onConfirm,
  onWaitlist,
  onDetermine,
  onMove,
}: PersonDecisions): boolean => [onConfirm, onWaitlist, onDetermine, onMove].some(Boolean)

/** What the proposal of the term decided; counts are the solver's, never a bed sum. */
export type CapacityProposal = {
  suitable: number
  /** Reasons A, B, C and N. */
  unsuitable: number
  /** Reason R. */
  manual: number
  /** Beds the confirmed and the suitable take by the proposal (solver `beds`). */
  baseUsed: number
  extraUsed: number
}

export type TermCapacity = {
  confirmed: number
  pending: number
  waitlisted: number
  /** The event has rooms at all; without them no capacity is recorded. */
  hasRooms: boolean
  /** Of the rooms available in the term. */
  baseBeds: number
  extraBeds: number
  /** Missing without a valid proposal (conflict, never evaluated). */
  proposal?: CapacityProposal
}

/**
 * One queue of the term: the unconfirmed people of one determining value of
 * the hard attribute (the "room type" of spec v4 §1), or everyone without a
 * hard attribute. People needing a manual determination are in no queue.
 */
export type TermQueue = {
  id: string
  /** E.g. "Žena"; "Všichni" without a hard attribute. */
  label: string
  pending: number
  waitlisted: number
  /** Missing without a valid proposal. */
  suitable?: number
  unsuitable?: number
}

export type EvidenceRoom = { id: string; label: string; baseBeds: number; extraBeds: number }

/** One person of the stored order, as the run used them (EvaluationSnapshot). */
export type EvidencePerson = {
  id: string
  position: number
  name: string
  /** Already formatted, e.g. "12. 3. 2027 18:41:07.120". */
  queuedAt: string
  answer: string
  /** The determination valid for that answer, e.g. "Žena". */
  determinedAs?: string
  /** Missing when the run produced no proposal (failed, timed out, conflict). */
  result?: ProposalResult
  reason?: ReasonCode
}

// The history of the evaluation: runs, order changes, determinations and decisions.

type HistoryBase = {
  id: string
  /** Already formatted, e.g. "dnes 14:32". */
  at: string
  /** Who did it, e.g. "Marie Králová"; "Automaticky" for a run the system started. */
  author: string
}

/** A stored run of the evaluation (accommodation_run). */
export type HistoryRun = HistoryBase & {
  kind: "run"
  termLabel: string
  status: "solved" | "infeasible" | "timeout" | "failed"
  /** E.g. "11 vhodných · 3 neubytovatelní · 2 ruční určení". */
  summary?: string
}

/** A manual change of position (accommodation_intervention, kind position). */
export type HistoryMove = HistoryBase & {
  kind: "move"
  person: string
  /** E.g. "1. turnus · fronta Žena". */
  queueLabel: string
  fromPosition: number
  toPosition: number
  reason: string
}

/** A determination of the effective value (accommodation_intervention, kind manual_value). */
export type HistoryDetermination = HistoryBase & {
  kind: "determination"
  person: string
  answer: string
  value: string
  reason: string
}

/** One person's decision in one term, individual or from a bulk confirmation. */
export type HistoryDecision = HistoryBase & {
  kind: "decision"
  person: string
  termLabel: string
  fromState: string
  toState: string
  /** The proposal or the individual decision used, e.g. "Hromadně z návrhu z 14:32". */
  basis: string
}

/** A bulk confirmation of a term's proposal, one entry for the whole batch. */
export type HistoryBulk = HistoryBase & {
  kind: "bulk"
  termLabel: string
  count: number
  /** E.g. "Návrh z 14:32". */
  basis: string
}

export type HistoryEntry =
  HistoryRun | HistoryMove | HistoryDetermination | HistoryDecision | HistoryBulk
