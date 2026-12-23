import { useState } from "react"

import { readApiError } from "@/lib/apiError"

import { type TermEvaluationData } from "@/features/accommodation/api/evaluationSchemas"
import { useConfirmProposal } from "@/features/accommodation/hooks/useConfirmProposal"

/** The confirmation the organizer is shown: one proposal, one key. */
type BulkAttempt = { runId: string; submissionKey: string; people: string[]; remaining?: string }

function participations(count: number) {
  if (count === 1) return "1 účast"
  if (count >= 2 && count <= 4) return `${count} účasti`
  return `${count} účastí`
}

/**
 * Confirming everyone the term's current proposal suggests: the list is frozen
 * with the run it belongs to, and a stale proposal is refused, never confirmed.
 */
export function useBulkConfirmation(
  organizationId: string,
  eventId: string,
  termId: string,
  data: TermEvaluationData | undefined,
) {
  const confirmProposal = useConfirmProposal(organizationId, eventId, termId)
  const [bulk, setBulk] = useState<BulkAttempt | null>(null)
  const [confirmedResult, setConfirmedResult] = useState<string | undefined>()

  const error = confirmProposal.isError ? readApiError(confirmProposal.error) : null
  const isStale =
    error?.code === "proposal_stale" ||
    error?.code === "proposal_unavailable" ||
    error?.code === "nothing_to_confirm"
  const isOverLimit = error?.code === "free_participant_limit"
  const confirmableRunId =
    data?.status === "current" && data.proposalRun?.isCurrent ? data.proposalRun.id : undefined
  const close = () => {
    confirmProposal.reset()
    setBulk(null)
  }

  const start = () => {
    if (!data || !confirmableRunId) return
    const proposal = data.capacity.proposal
    const remaining = [
      proposal && proposal.unsuitable > 0 ? `${proposal.unsuitable} neubytovatelní` : null,
      proposal && proposal.manual > 0 ? `${proposal.manual} ruční určení` : null,
    ]
      .filter(Boolean)
      .join(", ")
    setBulk({
      runId: confirmableRunId,
      submissionKey: crypto.randomUUID(),
      people: data.order
        .filter((entry) => entry.result === "suitable")
        .map((entry) => `${entry.firstName} ${entry.lastName}`),
      remaining: remaining || undefined,
    })
  }

  const confirm = () => {
    if (!bulk || !data) return
    confirmProposal.mutate(
      { runId: bulk.runId, submissionKey: bulk.submissionKey },
      {
        onSuccess: (result) => {
          setConfirmedResult(
            `Potvrzeno ${participations(result.confirmed.length)} v termínu ${data.term.label}.`,
          )
          close()
        },
      },
    )
  }

  return {
    confirmedResult,
    clearConfirmedResult: () => setConfirmedResult(undefined),
    /** Opens the confirmation; undefined while the term has no current proposal. */
    onConfirmAll: confirmableRunId ? start : undefined,
    dialog: {
      isOpen: bulk !== null,
      state: isStale
        ? ("stale" as const)
        : isOverLimit
          ? ("refused" as const)
          : error
            ? ("failed" as const)
            : confirmProposal.isPending
              ? ("saving" as const)
              : ("review" as const),
      people: bulk?.people ?? [],
      remaining: bulk?.remaining,
      staleReason: isStale ? (error?.message ?? undefined) : undefined,
      refusedReason: isOverLimit ? (error?.message ?? undefined) : undefined,
      onOpenChange: (isOpen: boolean) => (isOpen ? undefined : close()),
      onReload: close,
      onConfirm: confirm,
    },
  }
}
