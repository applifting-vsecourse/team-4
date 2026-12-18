import { useEffect } from "react"
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  evaluationKeys,
  termMovesQueryOptions,
  termRunsQueryOptions,
} from "@/features/accommodation/api/evaluationQueryOptions"
import { type TermEvaluationData } from "@/features/accommodation/api/evaluationSchemas"

/**
 * The runs and order changes of the selected term. Another term keeps the
 * previous history until its own arrives, and a run stored while the term was
 * polled is read into the history.
 */
export function useTermHistory(
  organizationId: string,
  eventId: string,
  termId: string,
  evaluation: TermEvaluationData | undefined,
) {
  const queryClient = useQueryClient()
  const hasTerm = termId !== ""
  const runs = useInfiniteQuery({
    ...termRunsQueryOptions(organizationId, eventId, termId),
    enabled: hasTerm,
    placeholderData: keepPreviousData,
  })
  const moves = useQuery({
    ...termMovesQueryOptions(organizationId, eventId, termId),
    enabled: hasTerm,
    placeholderData: keepPreviousData,
  })
  const settled = `${evaluation?.status}/${evaluation?.proposalRun?.id}`
  useEffect(() => {
    void queryClient.invalidateQueries({
      queryKey: evaluationKeys.runs(organizationId, eventId, termId),
    })
  }, [queryClient, organizationId, eventId, termId, settled])

  return { runs, moves, isPlaceholder: runs.isPlaceholderData || moves.isPlaceholderData }
}

export type TermHistoryQueries = ReturnType<typeof useTermHistory>
