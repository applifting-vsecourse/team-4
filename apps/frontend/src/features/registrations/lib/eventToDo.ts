import type {
  EventToDo,
  FailedEmailRegistration,
  TermToDo,
} from "@/features/registrations/api/eventRegistrationSchemas"

export type EventParams = { organizationId: string; eventId: string }

export type ToDoItem =
  | { kind: "requests"; count: number }
  | { kind: "pending" | "unplaced"; count: number; term: TermToDo }
  | { kind: "email"; count: number; registration: FailedEmailRegistration }

export const toDoItemsOf = ({
  pendingRequestCount,
  terms,
  failedEmails,
}: EventToDo): ToDoItem[] => [
  ...(pendingRequestCount > 0 ? [{ kind: "requests" as const, count: pendingRequestCount }] : []),
  ...terms
    .filter((term) => term.pending > 0)
    .map((term) => ({ kind: "pending" as const, count: term.pending, term })),
  ...terms
    .filter((term) => term.unplaced > 0)
    .map((term) => ({ kind: "unplaced" as const, count: term.unplaced, term })),
  ...failedEmails.registrations.map((registration) => ({
    kind: "email" as const,
    count: registration.failedCount,
    registration,
  })),
]

/** The list shows the latest failed registrations only; the tab counts them all. */
export const toDoCountOf = (toDo: EventToDo): number =>
  toDoItemsOf(toDo).length + (toDo.failedEmails.total - toDo.failedEmails.registrations.length)

export const toDoKeyOf = (item: ToDoItem): string =>
  item.kind === "requests"
    ? item.kind
    : item.kind === "email"
      ? `${item.kind}-${item.registration.registrationId}`
      : `${item.kind}-${item.term.termId}`
