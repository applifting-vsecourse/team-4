import { keepPreviousData, useQuery } from "@tanstack/react-query"

import type { PremiumAccess } from "@/lib/premiumFeatures"

import {
  termRoomProposalQueryOptions,
  termWishesQueryOptions,
} from "@/features/accommodation/api/roomProposalQueryOptions"
import { RoommateWishStates } from "@/features/accommodation/components/RoommateWishStatesSection/RoommateWishStates"
import { toWishRows } from "@/features/accommodation/lib/roomProposalView"

export type RoommateWishStatesSectionProps = {
  organizationId: string
  eventId: string
  termId: string
  /** The hard attribute, e.g. "Pohlaví"; for "Nelze splnit". */
  attribute?: string | null
  /** Room proposals are Premium: without them only the saved state is shown. */
  proposalAccess: PremiumAccess
}

// The saved state is read live, so it follows a placement change or an applied
// proposal; the proposal's state comes from the term's room proposal, the same
// query the proposal section reads, so both always agree.
export function RoommateWishStatesSection({
  organizationId,
  eventId,
  termId,
  attribute,
  proposalAccess,
}: RoommateWishStatesSectionProps) {
  const isProposalShown = proposalAccess === "allowed"
  // Another term keeps the previous one shown until it arrives, as the
  // proposal and the placements above do.
  const wishes = useQuery({
    ...termWishesQueryOptions(organizationId, eventId, termId),
    placeholderData: keepPreviousData,
  })
  const proposal = useQuery({
    ...termRoomProposalQueryOptions(organizationId, eventId, termId),
    placeholderData: keepPreviousData,
    enabled: isProposalShown,
  })
  const shown = proposal.data?.lastSolved

  return (
    <RoommateWishStates
      rows={wishes.data ? toWishRows(wishes.data.wishes, shown?.layout?.wishes) : []}
      attribute={attribute}
      proposal={
        !isProposalShown
          ? "hidden"
          : // A failed poll keeps what was read, as the proposal section does.
            proposal.isError && !proposal.data
            ? "failed"
            : shown?.layout
              ? // An applied proposal still stands for the term until it changes.
                shown.isCurrent || shown.appliedAt
                ? "current"
                : "stale"
              : "none"
      }
      // Until the proposal is read too, "Bez návrhu" could be wrong. A failed
      // proposal read says so and keeps the saved state.
      isLoading={
        wishes.isPending || proposalAccess === "pending" || (isProposalShown && proposal.isPending)
      }
      isLoadFailed={wishes.isError && !wishes.data}
      onRetryLoad={() => {
        if (wishes.isError) void wishes.refetch()
        if (proposal.isError) void proposal.refetch()
      }}
    />
  )
}
