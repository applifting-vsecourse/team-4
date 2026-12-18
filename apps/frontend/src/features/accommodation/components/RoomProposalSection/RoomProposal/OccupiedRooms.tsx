import { ProposalRoomCard } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalRoomCard"
import type { RoomProposalLayout } from "@/features/accommodation/lib/roomProposalView"

export function OccupiedRooms({
  layout,
  hardAttribute,
  showPendingChanges: shouldShowPendingChanges,
}: {
  layout: RoomProposalLayout
  hardAttribute: string | null
  showPendingChanges: boolean
}) {
  const rooms = layout.rooms.filter((room) => room.people.length > 0)
  if (rooms.length === 0) return null
  return (
    <ul className="grid items-start gap-3 md:grid-cols-2">
      {rooms.map((room) => (
        <ProposalRoomCard
          key={room.id}
          room={room}
          hardAttribute={hardAttribute}
          showPendingChanges={shouldShowPendingChanges}
        />
      ))}
    </ul>
  )
}
