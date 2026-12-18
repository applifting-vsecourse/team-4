import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"

import { runEvidenceQueryOptions } from "@/features/accommodation/api/evaluationQueryOptions"
import { EvaluationHistory } from "@/features/accommodation/components/EvaluationHistory/EvaluationHistory"
import { type TermHistoryQueries } from "@/features/accommodation/components/TermEvaluationSection/hooks/useTermHistory"
import { RunEvidenceSheet } from "@/features/accommodation/components/TermEvaluationSection/RunEvidenceSheet/RunEvidenceSheet"
import {
  toEvidence,
  toHistoryMove,
  toHistoryRun,
  type AttributeLabels,
} from "@/features/accommodation/lib/evaluationView"

type TermHistoryProps = {
  organizationId: string
  eventId: string
  termLabel: string
  /** The hard attribute of the term, for the moves' queue labels. */
  attribute: string | null
  labels: AttributeLabels
  history: TermHistoryQueries
}

/** The term's runs and order changes, newest first, and the evidence of a run. */
export function TermHistory({
  organizationId,
  eventId,
  termLabel,
  attribute,
  labels,
  history: { runs, moves, isPlaceholder },
}: TermHistoryProps) {
  const [openRunId, setOpenRunId] = useState<string | null>(null)
  const evidence = useQuery({
    ...runEvidenceQueryOptions(organizationId, eventId, openRunId ?? ""),
    enabled: openRunId !== null,
  })
  // The moves a run used come before it.
  const entries = [
    ...(runs.data?.pages.flatMap((page) => page.runs) ?? []).map((run) => ({
      time: Date.parse(run.finishedAt),
      entry: toHistoryRun(run, termLabel),
    })),
    ...(moves.data ?? []).map((move) => ({
      time: Date.parse(move.createdAt),
      entry: toHistoryMove(move, attribute, labels),
    })),
  ]
    .sort((a, b) => b.time - a.time)
    .map(({ entry }) => entry)

  return (
    <>
      <EvaluationHistory
        title="Historie termínu"
        entries={entries}
        isLoading={isPlaceholder}
        isLoadFailed={(runs.isError && !runs.isFetchNextPageError) || moves.isError}
        onRetry={() => {
          if (runs.isError) void runs.refetch()
          if (moves.isError) void moves.refetch()
        }}
        more={
          runs.hasNextPage
            ? {
                onLoad: () => void runs.fetchNextPage(),
                isLoading: runs.isFetchingNextPage,
                isFailed: runs.isFetchNextPageError,
              }
            : undefined
        }
        onOpenRun={setOpenRunId}
      />
      {evidence.isError ? (
        <LoadError
          title="Doklad se nepodařilo načíst"
          isRetrying={evidence.isFetching}
          onRetry={() => evidence.refetch()}
        />
      ) : null}
      {evidence.data ? (
        <RunEvidenceSheet
          isOpen={openRunId !== null}
          onOpenChange={(isOpen) => (isOpen ? undefined : setOpenRunId(null))}
          {...toEvidence(evidence.data, labels)}
        />
      ) : null}
    </>
  )
}
