import { useState } from "react"

import { type TermEvaluationData } from "@/features/accommodation/api/evaluationSchemas"
import { type DeterminationTarget } from "@/features/accommodation/components/DeterminationDialog"
import { type ParticipationDecisionTarget } from "@/features/accommodation/components/ParticipationDecisionDialog/ParticipationDecisionDialog"
import { isMovable } from "@/features/accommodation/components/TermEvaluationSection/MoveInQueueDialog/MoveInQueueDialog"
import {
  type OrderPerson,
  type PersonDecisions,
} from "@/features/accommodation/lib/evaluationTypes"

/** What the organizer decides about one person of the order, and the dialog it opens. */
export function usePersonDecisions(
  data: TermEvaluationData | undefined,
  termId: string,
  termName: string,
) {
  const [deciding, setDeciding] = useState<ParticipationDecisionTarget | null>(null)
  const [determining, setDetermining] = useState<DeterminationTarget | null>(null)
  const [movingId, setMovingId] = useState<string | null>(null)
  const entryOf = (person: OrderPerson) =>
    data?.order.find((entry) => entry.registrationId === person.id)

  // Confirming someone without an effective value determines it in the same step.
  const openDecision = (person: OrderPerson, decision: "confirm" | "waitlist") => {
    const entry = entryOf(person)
    if (!entry || !data) return
    setDeciding({
      termId,
      term: termName,
      registrationId: entry.registrationId,
      person: person.name,
      decision,
      determination:
        decision === "confirm" && data.hardAttribute && entry.effectiveValue === null
          ? { hardAttribute: data.hardAttribute, answer: entry.answer }
          : undefined,
    })
  }

  const decisions: PersonDecisions = {
    onConfirm: (person) => openDecision(person, "confirm"),
    onWaitlist: (person) => openDecision(person, "waitlist"),
    onDetermine: data?.hardAttribute
      ? (person) => {
          const entry = entryOf(person)
          if (!entry) return
          setDetermining({
            registrationId: entry.registrationId,
            person: person.name,
            answer: entry.answer,
            current: entry.determinedValue,
          })
        }
      : undefined,
    // Only someone who can stand next to another person of the queue.
    canMove: (person) => (data ? isMovable(data, person.id) : false),
    onMove: (person) => setMovingId(person.id),
  }

  return {
    decisions,
    dialogs: {
      deciding,
      determining,
      movingId,
      onCloseDecision: () => setDeciding(null),
      onCloseDetermination: () => setDetermining(null),
      onCloseMove: () => setMovingId(null),
    },
  }
}

export type PersonDecisionDialogsState = ReturnType<typeof usePersonDecisions>["dialogs"]
