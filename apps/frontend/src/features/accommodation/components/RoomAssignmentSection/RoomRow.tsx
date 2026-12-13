import { useState, type DragEvent, type ReactNode } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

import {
  DRAG_TYPE,
  isStillOver,
} from "@/features/accommodation/components/RoomAssignmentSection/lib/dragAndDrop"
import { RoomFlags } from "@/features/accommodation/components/RoomAssignmentSection/RoomFlags"
import { RoomCardHeading } from "@/features/accommodation/components/RoomCardHeading"
import type { BoardRoom } from "@/features/accommodation/lib/placements"

type RoomRowProps = {
  room: BoardRoom
  onDrop?: (event: DragEvent) => void
  children: ReactNode
}

export function RoomRow({ room, onDrop, children }: RoomRowProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isOver, setIsOver] = useState(false)
  const isOverCapacity = room.people.length > room.baseBeds + room.extraBeds
  const capacity = room.baseBeds + room.extraBeds
  const freePlaces =
    room.free === 1
      ? "1 volné místo"
      : room.free >= 2 && room.free <= 4
        ? `${room.free} volná místa`
        : `${room.free} volných míst`

  return (
    <li>
      <Collapsible
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <section
          aria-label={`Pokoj ${room.label}`}
          className={cn(
            "overflow-hidden rounded-lg border border-border bg-card",
            isOver && onDrop && "outline-2 outline-offset-2 outline-success",
            isOver && !onDrop && "outline-2 outline-offset-2 outline-destructive",
          )}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
            event.preventDefault()
            event.dataTransfer.dropEffect = onDrop ? "move" : "none"
            setIsOver(true)
          }}
          onDragLeave={(event) => setIsOver(isStillOver(event))}
          onDrop={(event) => {
            setIsOver(false)
            if (onDrop) onDrop(event)
            else if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault()
          }}
        >
          <div className="flex min-w-0 bg-card transition-colors hover:bg-accent/50">
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="disclosureHeading"
                size="disclosure"
                className="group h-auto min-h-11 min-w-0 flex-1 items-center justify-start text-left whitespace-normal"
                aria-label={`${room.label}, ${room.people.length} ze ${capacity}, ${room.isAvailable ? (isOverCapacity ? "překročena kapacita" : freePlaces) : "nedostupný pokoj"}`}
              >
                <RoomCardHeading
                  label={room.label}
                  occupied={room.people.length}
                  capacity={capacity}
                  leading={
                    <IconChevronDown
                      aria-hidden
                      className="shrink-0 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90 motion-reduce:transition-none"
                    />
                  }
                >
                  <RoomFlags room={room} />
                  {!room.isAvailable ? (
                    <span className="text-sm text-destructive">Nedostupný pokoj</span>
                  ) : isOverCapacity ? (
                    <span className="text-sm text-destructive">Překročena kapacita</span>
                  ) : null}
                </RoomCardHeading>
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent>
            <div className="border-t border-border bg-card px-3 py-3 sm:px-4">{children}</div>
          </CollapsibleContent>
        </section>
      </Collapsible>
    </li>
  )
}
