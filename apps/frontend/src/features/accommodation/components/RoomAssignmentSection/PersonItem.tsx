import type { DragEvent } from "react"
import { IconDotsVertical, IconGripVertical, IconLoader2, IconLock } from "@tabler/icons-react"

import { ActionTooltip } from "@/components/ActionTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import type { BoardPerson, BoardRoom } from "@/features/accommodation/lib/placements"

type PersonItemProps = {
  person: BoardPerson
  shouldShowValue: boolean
  rooms: BoardRoom[]
  isDisabled: boolean
  onDragStart: (event: DragEvent) => void
  onMove: (roomId: string | null) => unknown
  onLock: (isLocked: boolean) => unknown
}

export function PersonItem({
  person,
  rooms,
  shouldShowValue,
  isDisabled,
  onDragStart,
  onMove,
  onLock,
}: PersonItemProps) {
  const isPlaced = person.roomId !== null
  // A locked placement is neither moved nor removed until it is unlocked.
  const isMovable = !person.isLocked
  const targets = rooms.filter((room) => room.id !== person.roomId && room.isAvailable)

  return (
    <li
      draggable={!isDisabled && isMovable}
      onDragStart={onDragStart}
      // Its own layer, so the dragged copy keeps the rounded shape without the page behind it.
      className="flex transform-gpu items-center gap-2 rounded-md hover:bg-accent"
    >
      {person.isPending ? (
        <IconLoader2
          aria-hidden
          className="size-4 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none"
        />
      ) : (
        <IconGripVertical
          aria-hidden
          className="size-4 shrink-0 cursor-grab text-muted-foreground"
        />
      )}
      <span className={cn("min-w-0 flex-1 text-sm", person.isPending && "text-muted-foreground")}>
        {person.name}
      </span>
      {person.isPending ? (
        <span
          role="status"
          className="shrink-0 text-xs text-muted-foreground"
        >
          Ukládá se…
        </span>
      ) : null}
      {person.isLocked ? (
        <ActionTooltip label="Změna pokoje vyžaduje odemčení">
          <span
            role="img"
            aria-label="Zamčené umístění"
            aria-describedby={`locked-placement-${person.id}`}
            className="shrink-0"
          >
            <IconLock
              className="size-3.5"
              aria-hidden
            />
          </span>
        </ActionTooltip>
      ) : null}
      {person.isLocked ? (
        <span
          id={`locked-placement-${person.id}`}
          className="sr-only"
        >
          Změna pokoje vyžaduje odemčení
        </span>
      ) : null}
      {shouldShowValue ? (
        <Badge variant="outline">{person.value ?? "Bez určující hodnoty"}</Badge>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ActionTooltip label="Akce účastníka">
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={isDisabled}
              aria-label={`Akce: ${person.name}`}
            >
              <IconDotsVertical aria-hidden />
            </Button>
          </ActionTooltip>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {isMovable && targets.length > 0 ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {isPlaced ? "Přesunout do pokoje" : "Umístit do pokoje"}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {targets.map((room) => (
                  <DropdownMenuItem
                    key={room.id}
                    onSelect={() => onMove(room.id)}
                  >
                    {room.label} (volná místa: {room.free})
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}
          {isPlaced ? (
            <>
              <DropdownMenuItem onSelect={() => onLock(!person.isLocked)}>
                {person.isLocked ? "Odemknout umístění" : "Zamknout umístění"}
              </DropdownMenuItem>
              {isMovable ? (
                <DropdownMenuItem onSelect={() => onMove(null)}>Odebrat z pokoje</DropdownMenuItem>
              ) : null}
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}
