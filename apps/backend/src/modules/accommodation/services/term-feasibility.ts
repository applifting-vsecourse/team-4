import { ManualValue } from '@/modules/accommodation/domain/effective-value';
import {
  buildEvaluation,
  TermRoom,
} from '@/modules/accommodation/domain/evaluation-input';
import {
  AccommodationEvaluationRepository,
  TermData,
} from '@/modules/accommodation/repositories/accommodation-evaluation.repository';
import { HardAttributeAnswers } from '@/modules/accommodation/repositories/hard-attribute-answers.repository';
import { solveAssignmentInWorker } from '@/modules/accommodation/solver/solver-runner';
import { bedTotals } from '@/modules/events/domain/event';
import { Injectable } from '@nestjs/common';

/** A term as the check reads it: its data and the answers to the hard attribute. */
export type FeasibilityTerm = TermData & {
  answers: Map<string, string | null>;
};

/**
 * Whether the confirmed participants fit: `fits`, refused by the beds
 * (`no_capacity`) or by the rules of who may share a room
 * (`incompatible_rooms`), or `unavailable` when the check did not finish,
 * which is never taken as a pass.
 */
export type Feasibility =
  'fits' | 'no_capacity' | 'incompatible_rooms' | 'unavailable';

/** Base and extra beds of the available rooms, by the shared sum (§3.6). */
export const capacityOf = (rooms: TermRoom[]): number => {
  const totals = bedTotals(
    rooms.map((room) => ({ ...room, isAvailable: true })),
  );
  return totals.baseBeds + totals.extraBeds;
};

/**
 * The one rule for "do the confirmed participants still fit the term"
 * (data-model.md §3.6, #560): the phase-1 solve of the confirmed set, rooms
 * split by the hard attribute. Confirming a person and changing or deleting a
 * room ask it with what they would change. It reads and saves nothing under a
 * lock: the caller compares the term's `inputVersion` when it writes.
 */
@Injectable()
export class TermFeasibility {
  constructor(
    private readonly terms: AccommodationEvaluationRepository,
    private readonly hardAnswers: HardAttributeAnswers,
  ) {}

  /** The term now, with the answers its hard attribute reads; null when not the event's. */
  async load(eventId: string, termId: string): Promise<FeasibilityTerm | null> {
    const term = await this.terms.findTerm(eventId, termId);
    if (!term) return null;
    const hard = term.rules.hardAttribute;
    const answers = hard
      ? await this.hardAnswers.answers(
          eventId,
          hard.attribute,
          term.participants.map((participant) => participant.registrationId),
        )
      : new Map<string, string | null>();
    return { ...term, answers };
  }

  /**
   * Whether the confirmed participants fit `rooms` (the term's own when
   * left out), with `confirming` confirmed as well.
   */
  async check(
    term: FeasibilityTerm,
    change: {
      rooms?: TermRoom[];
      confirming?: { registrationId: string; manualValue: ManualValue | null };
    } = {},
  ): Promise<Feasibility> {
    const { confirming } = change;
    const rooms = change.rooms ?? term.rooms;
    const confirmed = term.participants.filter(
      (participant) =>
        participant.isConfirmed ||
        participant.registrationId === confirming?.registrationId,
    ).length;
    // What the solve would say without solving: more people than beds never
    // fit, and without a hard attribute anyone may share any room.
    if (confirmed > capacityOf(rooms)) return 'no_capacity';
    if (!term.rules.hardAttribute) return 'fits';
    const { input } = buildEvaluation(
      term.rules,
      rooms,
      term.participants.map((participant) => {
        const isConfirming =
          participant.registrationId === confirming?.registrationId;
        return {
          ...participant,
          isConfirmed: participant.isConfirmed || isConfirming,
          manualValue: isConfirming
            ? confirming.manualValue
            : participant.manualValue,
          answer: term.answers.get(participant.registrationId) ?? null,
        };
      }),
      term.storedOrder,
    );
    // Only the confirmed set has to fit; nobody else is being decided.
    const result = await solveAssignmentInWorker(
      { ...input, candidates: [] },
      { phase: 1 },
    );
    if (result.status === 'timeout') return 'unavailable';
    if (result.status === 'infeasible') {
      return result.constraint === 'capacity'
        ? 'no_capacity'
        : 'incompatible_rooms';
    }
    return 'fits';
  }
}
