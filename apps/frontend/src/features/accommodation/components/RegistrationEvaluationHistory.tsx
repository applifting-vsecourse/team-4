import { useQuery } from "@tanstack/react-query"

import { LoadingBlock } from "@/components/LoadingBlock"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPragueDateTime } from "@/lib/date"
import { PARTICIPATION_LABELS } from "@/lib/participation"

import { registrationAccommodationQueryOptions } from "@/features/accommodation/api/evaluationQueryOptions"
import { EvaluationHistory } from "@/features/accommodation/components/EvaluationHistory/EvaluationHistory"
import { useAttributeLabels } from "@/features/accommodation/hooks/useAttributeLabels"
import { type HistoryEntry } from "@/features/accommodation/lib/evaluationTypes"
import { toHistoryMove } from "@/features/accommodation/lib/evaluationView"

type RegistrationEvaluationHistoryProps = {
  organizationId: string
  eventId: string
  registrationId: string
  person: string
}

// The immutable record of the determinations, the decisions on participation
// and the moves in the terms' orders of this registration, newest first.
export function RegistrationEvaluationHistory({
  organizationId,
  eventId,
  registrationId,
  person,
}: RegistrationEvaluationHistoryProps) {
  const labels = useAttributeLabels(organizationId, eventId)
  const accommodation = useQuery(
    registrationAccommodationQueryOptions(organizationId, eventId, registrationId),
  )
  if (accommodation.isPending) {
    return (
      <LoadingBlock label="Načítání historie vyhodnocení">
        <Skeleton className="h-32 w-full" />
      </LoadingBlock>
    )
  }
  const hard = accommodation.data?.hardAttribute ?? null
  const attribute = hard?.attribute ?? "gender"
  return (
    <EvaluationHistory
      title="Historie vyhodnocení"
      isLoadFailed={accommodation.isError}
      onRetry={() => void accommodation.refetch()}
      entries={[
        ...(accommodation.data?.history ?? []).map((record): HistoryEntry & { sortAt: string } => ({
          kind: "determination",
          id: record.id,
          sortAt: record.createdAt,
          at: formatPragueDateTime(record.createdAt),
          author: record.actor.name,
          person,
          answer: labels.value(attribute, record.answer),
          value: labels.value(attribute, record.value),
          reason: record.reason,
        })),
        ...(accommodation.data?.decisions ?? []).map(
          (record): HistoryEntry & { sortAt: string } => ({
            kind: "decision",
            id: record.id,
            sortAt: record.createdAt,
            at: formatPragueDateTime(record.createdAt),
            author: record.actor.name,
            person,
            termLabel: record.termLabel,
            fromState: PARTICIPATION_LABELS[record.from],
            toState: PARTICIPATION_LABELS[record.to],
            basis: record.run
              ? `Hromadně z návrhu z ${formatPragueDateTime(record.run.finishedAt)} (${record.batchSize} ${record.batchSize === 1 ? "osoba" : "osob"})`
              : "Jednotlivé rozhodnutí organizátora",
          }),
        ),
        ...(accommodation.data?.moves ?? []).map((move): HistoryEntry & { sortAt: string } => ({
          ...toHistoryMove(move, hard?.attribute ?? null, labels),
          sortAt: move.createdAt,
        })),
        // The newest first, across every record.
      ].sort((a, b) => b.sortAt.localeCompare(a.sortAt))}
    />
  )
}
