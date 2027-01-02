import { useEffect, useRef } from "react"
import { IconCalendarX } from "@tabler/icons-react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { EmptyState } from "@/components/EmptyState"
import { readApiError } from "@/lib/apiError"
import { formatPragueDateTime } from "@/lib/date"

import { termRoomProposalQueryOptions } from "@/features/accommodation/api/roomProposalQueryOptions"
import { ApplyProposalAction } from "@/features/accommodation/components/ApplyProposalAction/ApplyProposalAction"
import { useProposeRooms } from "@/features/accommodation/components/RoomProposalSection/hooks/useProposeRooms"
import { ProposalSummary } from "@/features/accommodation/components/RoomProposalSection/ProposalSummary"
import {
  RoomProposal,
  type RoomProposalProps,
} from "@/features/accommodation/components/RoomProposalSection/RoomProposal/RoomProposal"
import { RoomProposalFrame } from "@/features/accommodation/components/RoomProposalSection/RoomProposalFrame"
import type { RoomProposalSectionProps } from "@/features/accommodation/components/RoomProposalSection/RoomProposalSection"
import { toEvaluationTerm } from "@/features/accommodation/lib/evaluationView"
import {
  asApplied,
  hasApplyChanges,
  toApplyChanges,
  toProposalLayout,
} from "@/features/accommodation/lib/roomProposalView"

const PROPOSE_FAILED = "Zkuste to prosím znovu."

export function RoomProposalSectionContent({
  attribute,
  organizationId,
  eventId,
  terms,
  termId,
  presentation = "full",
  onViewProposal,
  onProposalReady,
  canAutoOpen = true,
  onApplied,
}: RoomProposalSectionProps) {
  const hasTerm = termId !== ""
  const proposal = useQuery({
    ...termRoomProposalQueryOptions(organizationId, eventId, termId),
    enabled: hasTerm,
    placeholderData: keepPreviousData,
  })
  const propose = useProposeRooms(organizationId, eventId)
  const waitingForProposal = useRef<{ termId: string; previousId: string | null } | null>(null)
  // A request on its way belongs to the term it was made for, also after Back/Forward.
  const { reset } = propose
  useEffect(() => {
    reset()
    waitingForProposal.current = null
  }, [reset, termId])

  useEffect(() => {
    const waiting = waitingForProposal.current
    const finished = proposal.data?.lastSolved
    if (waiting && !canAutoOpen) {
      waitingForProposal.current = null
      return
    }
    if (
      waiting?.termId !== termId ||
      proposal.isPlaceholderData ||
      proposal.data?.status === "running" ||
      (proposal.data?.status !== "current" && proposal.data?.status !== "stale") ||
      !finished ||
      finished.id === waiting.previousId ||
      finished.status !== "solved" ||
      !finished.layout
    ) {
      return
    }

    waitingForProposal.current = null
    onProposalReady?.(waiting.termId)
  }, [canAutoOpen, onProposalReady, proposal.data, proposal.isPlaceholderData, termId])

  if (terms.length === 0) {
    return (
      <RoomProposalFrame>
        <EmptyState
          icon={IconCalendarX}
          title="Akce zatím nemá žádný termín"
        />
      </RoomProposalFrame>
    )
  }

  const common = {
    terms: terms.map(toEvaluationTerm),
    selectedTermId: termId,
  }
  const unknownTerm = { ...common, mode: "manual", status: "none" } satisfies RoomProposalProps

  if (proposal.isPending) {
    if (presentation === "summary") {
      return (
        <ProposalSummary
          isLoading
          organizationId={organizationId}
          eventId={eventId}
        />
      )
    }
    return (
      <RoomProposal
        {...unknownTerm}
        isLoading
      />
    )
  }
  // A failed poll keeps what was shown; only a term never loaded is an error.
  if (proposal.isError && !proposal.data) {
    if (presentation === "summary") {
      return (
        <ProposalSummary
          isLoadFailed
          onRetryLoad={() => void proposal.refetch()}
          organizationId={organizationId}
          eventId={eventId}
        />
      )
    }
    return (
      <RoomProposal
        {...unknownTerm}
        isLoadFailed
        onRetryLoad={() => void proposal.refetch()}
      />
    )
  }
  const data = proposal.data
  if (!data) return null
  const shown = data.lastSolved
  const proposed = shown?.layout ? toProposalLayout(shown.layout) : undefined
  // Applied and nothing changed since: the saved placements are its rooms.
  const layout = proposed && shown?.appliedAt ? asApplied(proposed) : proposed
  const isShownStale = shown ? !shown.isCurrent && !shown.appliedAt : false
  const term = common.terms.find((t) => t.id === termId)
  const status = propose.isPending ? "running" : data.status
  const proposeError = propose.isError
    ? (readApiError(propose.error).message ?? PROPOSE_FAILED)
    : undefined

  if (presentation === "summary") {
    return (
      <ProposalSummary
        termLabel={term?.label}
        termDates={term?.dates}
        mode={data.mode}
        hardRule={attribute ? `Rozdělení podle ${attribute.toLocaleLowerCase("cs")}` : undefined}
        status={status}
        layout={layout}
        isShownStale={isShownStale}
        proposedAt={shown ? formatPragueDateTime(shown.finishedAt) : undefined}
        scheduledAt={data.scheduledAt ? formatPragueDateTime(data.scheduledAt) : undefined}
        isSwitching={proposal.isPlaceholderData}
        isRunning={status === "running"}
        proposeError={proposeError}
        onPropose={() => {
          waitingForProposal.current = { termId, previousId: data.lastSolved?.id ?? null }
          propose.mutate(termId)
        }}
        onViewProposal={onViewProposal}
        organizationId={organizationId}
        eventId={eventId}
      />
    )
  }

  return (
    <RoomProposal
      {...common}
      attribute={attribute}
      proposalHardAttribute={shown?.hardAttribute ?? null}
      isSwitching={proposal.isPlaceholderData}
      mode={data.mode}
      // While the request is on its way the term already reads as running.
      status={status}
      layout={layout}
      proposedAt={shown ? formatPragueDateTime(shown.finishedAt) : undefined}
      isShownStale={isShownStale}
      hasApplyAction={Boolean(
        shown?.isCurrent && proposed && hasApplyChanges(toApplyChanges(proposed)),
      )}
      onPropose={() => propose.mutate(termId)}
      applyAction={
        // The dialog reviews the proposal's own changes, also while the
        // refetch after applying turns the shown layout into the applied one.
        shown && proposed && term ? (
          <ApplyProposalAction
            // A new term closes the dialog: it reviewed this term's proposal.
            key={termId}
            organizationId={organizationId}
            eventId={eventId}
            termId={termId}
            term={`${term.label}, ${term.dates}`}
            proposalId={shown.id}
            layout={proposed}
            canApply={shown.isCurrent && status !== "running"}
            onPropose={() => propose.mutate(termId)}
            onApplied={onApplied}
          />
        ) : null
      }
      proposeError={proposeError}
    />
  )
}
