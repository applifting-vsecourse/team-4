import { type TermEvaluationData } from "@/features/accommodation/api/evaluationSchemas"
import { DeterminationDialog } from "@/features/accommodation/components/DeterminationDialog"
import { ParticipationDecisionDialog } from "@/features/accommodation/components/ParticipationDecisionDialog/ParticipationDecisionDialog"
import { type PersonDecisionDialogsState } from "@/features/accommodation/components/TermEvaluationSection/hooks/usePersonDecisions"
import { MoveInQueueDialog } from "@/features/accommodation/components/TermEvaluationSection/MoveInQueueDialog/MoveInQueueDialog"

type PersonDecisionDialogsProps = {
  organizationId: string
  eventId: string
  term: TermEvaluationData
  dialogs: PersonDecisionDialogsState
}

/** The dialog of the decision the organizer opened from the order, if any. */
export function PersonDecisionDialogs({
  organizationId,
  eventId,
  term,
  dialogs,
}: PersonDecisionDialogsProps) {
  return (
    <>
      {dialogs.movingId ? (
        <MoveInQueueDialog
          organizationId={organizationId}
          eventId={eventId}
          term={term}
          registrationId={dialogs.movingId}
          onClose={dialogs.onCloseMove}
        />
      ) : null}
      {dialogs.deciding ? (
        <ParticipationDecisionDialog
          organizationId={organizationId}
          eventId={eventId}
          target={dialogs.deciding}
          onClose={dialogs.onCloseDecision}
        />
      ) : null}
      {dialogs.determining && term.hardAttribute ? (
        <DeterminationDialog
          organizationId={organizationId}
          eventId={eventId}
          hardAttribute={term.hardAttribute}
          target={dialogs.determining}
          onClose={dialogs.onCloseDetermination}
        />
      ) : null}
    </>
  )
}
