import { ParticipationStatus } from '@/modules/registrations/domain/registration';

/** One term with its participations and saved room placements. */
export type ToDoTermInput = {
  id: string;
  label: string;
  participations: readonly {
    registrationId: string;
    status: ParticipationStatus;
  }[];
  /** Registrations with a saved room in this term; a proposal is not saved. */
  placedRegistrationIds: readonly string[];
};

export type EventToDoInput = {
  /** By start. */
  terms: readonly ToDoTermInput[];
  pendingRequestCount: number;
};

export type TermToDo = {
  termId: string;
  label: string;
  /** Participations waiting for the evaluation. */
  pending: number;
  /** Confirmed participations without a saved room. */
  unplaced: number;
};

/** Správa akce → Přehled → K vyřízení (F36): what waits for the organizer. */
export type EventToDo = {
  pendingRequestCount: number;
  terms: TermToDo[];
};

export const eventToDo = (input: EventToDoInput): EventToDo => ({
  pendingRequestCount: input.pendingRequestCount,
  terms: input.terms.map((term) => {
    const confirmed = new Set(
      term.participations
        .filter((entry) => entry.status === 'confirmed')
        .map((entry) => entry.registrationId),
    );
    // Only a confirmed participation's room counts as an assignment.
    const placed = new Set(
      term.placedRegistrationIds.filter((id) => confirmed.has(id)),
    );
    return {
      termId: term.id,
      label: term.label,
      pending: term.participations.filter((entry) => entry.status === 'pending')
        .length,
      unplaced: confirmed.size - placed.size,
    };
  }),
});
