import { ProposalPerson } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalPerson"
import {
  unplacedReasonText,
  type RoomProposalLayout,
} from "@/features/accommodation/lib/roomProposalView"

export function UnplacedList({
  layout,
  attribute,
  hardAttribute,
  showPendingChanges: shouldShowPendingChanges,
}: {
  layout: RoomProposalLayout
  attribute?: string | null
  hardAttribute: string | null
  showPendingChanges: boolean
}) {
  return (
    <section
      aria-labelledby="room-proposal-unplaced-heading"
      className="space-y-2"
    >
      <h3
        id="room-proposal-unplaced-heading"
        className="text-sm font-medium"
      >
        Bez pokoje v návrhu
      </h3>
      <ul className="space-y-2">
        {layout.unplaced.map((person) => (
          <li
            key={person.id}
            className="space-y-1"
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <ProposalPerson
                person={person}
                hardAttribute={hardAttribute}
                showPendingChanges={shouldShowPendingChanges}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {unplacedReasonText(person.reason, attribute)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
