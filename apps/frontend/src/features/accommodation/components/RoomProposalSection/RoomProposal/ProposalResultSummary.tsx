import { countWithCzechNoun } from "@/features/accommodation/components/RoomProposalSection/lib/proposalText"
import type { RoomProposalLayout } from "@/features/accommodation/lib/roomProposalView"

export function ProposalResultSummary({ layout }: { layout: RoomProposalLayout }) {
  const { summary } = layout
  const parts = [
    countWithCzechNoun(summary.placed, "ubytovaná osoba", "ubytované osoby", "ubytovaných osob"),
    countWithCzechNoun(summary.unplaced, "osoba bez pokoje", "osoby bez pokoje", "osob bez pokoje"),
    countWithCzechNoun(summary.rooms, "obsazený pokoj", "obsazené pokoje", "obsazených pokojů"),
    countWithCzechNoun(summary.extraBeds, "přistýlka", "přistýlky", "přistýlek"),
  ]
  return (
    <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
      {parts.map((part, index) => (
        <span key={part}>
          {index > 0 ? <span aria-hidden="true">· </span> : null}
          {part}
        </span>
      ))}
    </p>
  )
}
