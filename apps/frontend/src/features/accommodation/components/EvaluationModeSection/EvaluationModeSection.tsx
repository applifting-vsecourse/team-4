import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PremiumLock } from "@/components/PremiumLock"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import { Skeleton } from "@/components/ui/skeleton"
import type { PremiumAccess } from "@/lib/premiumFeatures"

import { evaluationModeQueryOptions } from "@/features/accommodation/api/evaluationQueryOptions"
import { roomProposalModeQueryOptions } from "@/features/accommodation/api/roomProposalQueryOptions"
import { AutomationSettings } from "@/features/accommodation/components/EvaluationModeSection/AutomationSettings"
import { useSaveEvaluationMode } from "@/features/accommodation/hooks/useSaveEvaluationMode"
import { useSaveRoomProposalMode } from "@/features/accommodation/hooks/useSaveRoomProposalMode"

type EvaluationModeSectionProps = {
  organizationId: string
  eventId: string
  /** Room proposals are Premium; the evaluation mode is not. */
  roomProposalAccess: PremiumAccess
}

// The two independently saved modes share one form.
export function EvaluationModeSection({
  organizationId,
  eventId,
  roomProposalAccess,
}: EvaluationModeSectionProps) {
  const evaluation = useQuery(evaluationModeQueryOptions(organizationId, eventId))
  const rooms = useQuery(roomProposalModeQueryOptions(organizationId, eventId))
  const saveEvaluation = useSaveEvaluationMode(organizationId, eventId)
  const saveRooms = useSaveRoomProposalMode(organizationId, eventId)

  const content =
    evaluation.isPending || rooms.isPending ? (
      <LoadingBlock label="Načítání automatizace">
        <Skeleton className="h-52 w-full" />
      </LoadingBlock>
    ) : evaluation.isError || rooms.isError ? (
      <LoadError
        title="Automatizaci se nepodařilo načíst"
        isRetrying={evaluation.isFetching || rooms.isFetching}
        onRetry={() => {
          void evaluation.refetch()
          void rooms.refetch()
        }}
      />
    ) : (
      <AutomationSettings
        evaluationMode={evaluation.data}
        roomProposalMode={rooms.data}
        saveEvaluationMode={(mode) => saveEvaluation.mutateAsync(mode)}
        saveRoomProposalMode={(mode) => saveRooms.mutateAsync(mode)}
        canProposeRooms={roomProposalAccess === "allowed"}
        roomProposalLock={
          roomProposalAccess === "locked" ? (
            <PremiumLock
              feature="room_proposals"
              section="settings"
            />
          ) : null
        }
      />
    )

  return (
    <CollapsibleSection
      headingId="automation-heading"
      title="Automatizace"
      alwaysOpen
    >
      {content}
    </CollapsibleSection>
  )
}
