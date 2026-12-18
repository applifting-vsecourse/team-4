import { type TermEvaluationData } from "@/features/accommodation/api/evaluationSchemas"

export type QueuePlacement = "before" | "after"
export type OrderEntry = TermEvaluationData["order"][number]

/** The queue of the person: everyone unconfirmed without a hard attribute. */
export function queueOf(term: TermEvaluationData, registrationId: string): OrderEntry[] {
  const person = term.order.find((entry) => entry.registrationId === registrationId)
  if (!person) return []
  if (!term.hardAttribute) return term.order
  if (person.effectiveValue === null) return []
  return term.order.filter((entry) => entry.effectiveValue === person.effectiveValue)
}

/** Whether the person can be placed next to anyone: unconfirmed, in a queue of two or more. */
export const isMovable = (term: TermEvaluationData, registrationId: string) =>
  queueOf(term, registrationId).length > 1

/** The queue after placing the person right before or after the target. */
export function movedQueue(
  queue: readonly OrderEntry[],
  registrationId: string,
  targetId: string,
  placement: QueuePlacement,
): OrderEntry[] {
  const moved = queue.find((entry) => entry.registrationId === registrationId)
  const rest = queue.filter((entry) => entry.registrationId !== registrationId)
  const index = rest.findIndex((entry) => entry.registrationId === targetId)
  if (!moved || index < 0) return [...queue]
  rest.splice(placement === "before" ? index : index + 1, 0, moved)
  return rest
}
