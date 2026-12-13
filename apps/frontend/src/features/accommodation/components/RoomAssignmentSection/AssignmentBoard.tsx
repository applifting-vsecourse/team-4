import { useId, useState, type DragEvent } from "react"
import { IconBed, IconChevronDown } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"

import { DropZone } from "@/features/accommodation/components/RoomAssignmentSection/DropZone"
import { DRAG_TYPE } from "@/features/accommodation/components/RoomAssignmentSection/lib/dragAndDrop"
import { PersonItem } from "@/features/accommodation/components/RoomAssignmentSection/PersonItem"
import { RoomRow } from "@/features/accommodation/components/RoomAssignmentSection/RoomRow"
import type { BoardPerson, PlacementBoard } from "@/features/accommodation/lib/placements"

/** More unplaced participants than this fold away, so the sections below stay in reach. */
const UNPLACED_PREVIEW = 7

type AssignmentBoardProps = {
  board: PlacementBoard
  isInert: boolean
  isSaving: boolean
  onMove: (personId: string, roomId: string | null) => unknown
  onLock: (personId: string, isLocked: boolean) => unknown
}

export function AssignmentBoard({
  board,
  isInert,
  isSaving,
  onMove,
  onLock,
}: AssignmentBoardProps) {
  // A long "Bez pokoje" shows its first few; the rest open on request. Rooms
  // still take a drop from the folded list.
  const unplacedListId = useId()
  const [isAllUnplacedShown, setIsAllUnplacedShown] = useState(false)
  const isUnplacedFoldable = board.unplaced.length > UNPLACED_PREVIEW
  const shownUnplaced =
    isUnplacedFoldable && !isAllUnplacedShown
      ? board.unplaced.slice(0, UNPLACED_PREVIEW)
      : board.unplaced

  // Anything else dropped on a zone (a file, a text) is not a participant and is ignored.
  const drop = (roomId: string | null) => (event: DragEvent) => {
    event.preventDefault()
    const personId = event.dataTransfer.getData(DRAG_TYPE)
    const person = board.people.find((candidate) => candidate.id === personId)
    if (!isSaving && person && !person.isLocked && person.roomId !== roomId) {
      onMove(person.id, roomId)
    }
  }

  const person = (entry: BoardPerson) => (
    <PersonItem
      key={entry.id}
      person={entry}
      shouldShowValue={Boolean(board.hardAttribute)}
      rooms={board.rooms}
      isDisabled={isSaving}
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_TYPE, entry.id)
        event.dataTransfer.effectAllowed = "move"
      }}
      onMove={(roomId) => onMove(entry.id, roomId)}
      onLock={(isLocked) => onLock(entry.id, isLocked)}
    />
  )

  // From a medium panel width the unplaced participants stay beside the rooms,
  // below the organizer bar and in view while the rooms scroll, so a drag
  // needs no scrolling (room-assignment.css).
  return (
    <div
      inert={isInert}
      className="@container"
    >
      <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start">
        <div
          data-unplaced-panel
          className="@3xl:w-72 @3xl:shrink-0"
        >
          <DropZone
            listId={unplacedListId}
            footer={
              isUnplacedFoldable ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="group"
                  aria-expanded={isAllUnplacedShown}
                  aria-controls={unplacedListId}
                  onClick={() => setIsAllUnplacedShown((isShown) => !isShown)}
                >
                  <IconChevronDown
                    aria-hidden
                    className="transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none"
                  />
                  {isAllUnplacedShown
                    ? "Zobrazit méně"
                    : `Zobrazit všechny (${board.unplaced.length})`}
                </Button>
              ) : undefined
            }
            title="Bez pokoje"
            count={board.unplaced.length}
            description={
              board.unplaced.length === 0
                ? "Přetažením sem odeberete účastníka z pokoje."
                : undefined
            }
            onDrop={drop(null)}
          >
            {shownUnplaced.map(person)}
          </DropZone>
        </div>

        <div className="@container min-w-0 flex-1">
          {board.rooms.length === 0 ? (
            <EmptyState
              icon={IconBed}
              title="V termínu nejsou dostupné pokoje"
            />
          ) : (
            // Rooms keep their own height; a wider space shows more of them side by side.
            <ul className="grid items-start gap-2 @3xl:grid-cols-2 @6xl:grid-cols-3">
              {board.rooms.map((room) => (
                <RoomRow
                  key={room.id}
                  room={room}
                  onDrop={room.isAvailable ? drop(room.id) : undefined}
                >
                  {room.people.length > 0 ? (
                    <ul className="space-y-1">{room.people.map(person)}</ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Volný</p>
                  )}
                </RoomRow>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
