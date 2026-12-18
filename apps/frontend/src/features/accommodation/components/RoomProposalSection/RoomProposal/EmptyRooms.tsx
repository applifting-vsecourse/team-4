import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import { ROOM_WARNING_TEXT } from "@/features/accommodation/components/RoomProposalSection/lib/proposalText"
import { ProposalRoomCard } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalRoomCard"
import type { RoomProposalLayout } from "@/features/accommodation/lib/roomProposalView"

export function EmptyRooms({
  layout,
  hardAttribute,
}: {
  layout: RoomProposalLayout
  hardAttribute: string | null
}) {
  const rooms = layout.rooms.filter((room) => room.people.length === 0)
  const warned = rooms.filter((room) => room.warning)
  if (rooms.length === 0) return null
  return (
    <div className="space-y-2">
      {warned.length > 0 ? (
        <section aria-label="Upozornění prázdných pokojů">
          <ul className="space-y-1 text-sm text-muted-foreground">
            {warned.map((room) =>
              room.warning ? (
                <li key={room.id}>
                  <span className="font-medium text-foreground">{room.label}:</span>{" "}
                  {ROOM_WARNING_TEXT[room.warning]}
                </li>
              ) : null,
            )}
          </ul>
        </section>
      ) : null}
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="group min-h-11 w-full justify-between text-left"
          >
            Volné pokoje ({rooms.length})
            <IconChevronDown
              aria-hidden
              className="text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="grid items-start gap-3 pt-2 md:grid-cols-2">
            {rooms.map((room) => (
              <ProposalRoomCard
                key={room.id}
                room={room}
                hardAttribute={hardAttribute}
                showWarning={false}
                showPendingChanges={false}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
