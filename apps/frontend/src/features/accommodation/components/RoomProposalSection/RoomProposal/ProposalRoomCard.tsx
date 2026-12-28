import { RoomCardHeading } from "@/features/accommodation/components/RoomCardHeading"
import { ROOM_WARNING_TEXT } from "@/features/accommodation/components/RoomProposalSection/lib/proposalText"
import { ProposalPerson } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalPerson"
import type { RoomProposalLayout } from "@/features/accommodation/lib/roomProposalView"

type ProposalRoomCardProps = {
  room: RoomProposalLayout["rooms"][number]
  hardAttribute: string | null
  showWarning?: boolean
  showPendingChanges: boolean
}

export function ProposalRoomCard({
  room,
  hardAttribute,
  showWarning: shouldShowWarning = true,
  showPendingChanges: shouldShowPendingChanges,
}: ProposalRoomCardProps) {
  return (
    <li>
      <section
        aria-label={`Pokoj ${room.label}`}
        className="overflow-hidden rounded-lg border border-border bg-card"
      >
        <div className="flex min-h-11 items-center px-3 py-2">
          <RoomCardHeading
            label={room.label}
            occupied={room.people.length}
            capacity={room.beds + room.extraBeds}
          />
        </div>
        {shouldShowWarning && room.warning ? (
          <p className="px-3 pb-2 text-sm text-muted-foreground">
            {ROOM_WARNING_TEXT[room.warning]}
          </p>
        ) : null}
        {room.people.length > 0 ? (
          <ul className="space-y-1 px-3 pb-3">
            {room.people.map((person) => (
              <li
                key={person.id}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 py-0.5"
              >
                <ProposalPerson
                  person={person}
                  hardAttribute={hardAttribute}
                  showPendingChanges={shouldShowPendingChanges}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </li>
  )
}
