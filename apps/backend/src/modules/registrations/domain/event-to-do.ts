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

/** A registration with a transactional e-mail that ended as failed. */
export type FailedEmailRegistration = {
  registrationId: string;
  firstName: string;
  lastName: string;
  /** Failed messages of this registration that no later accepted one replaced. */
  failedCount: number;
};

/** The most registrations listed; `total` still counts all of them. */
export const FAILED_EMAIL_LIMIT = 20;

export type FailedEmails = {
  /** Registrations with a failed message, the latest failure first. */
  registrations: FailedEmailRegistration[];
  total: number;
};

export type EventToDoInput = {
  /** By start. */
  terms: readonly ToDoTermInput[];
  pendingRequestCount: number;
  failedEmails: FailedEmails;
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
  failedEmails: FailedEmails;
};

export const eventToDo = (input: EventToDoInput): EventToDo => ({
  pendingRequestCount: input.pendingRequestCount,
  failedEmails: input.failedEmails,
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
