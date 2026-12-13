import { useState, type DragEvent, type ReactNode } from "react"

import { cn } from "@/lib/utils"

import {
  DRAG_TYPE,
  isStillOver,
} from "@/features/accommodation/components/RoomAssignmentSection/lib/dragAndDrop"

type DropZoneProps = {
  listId: string
  title: string
  count: number
  description?: string
  /** Without it the zone accepts no drop. */
  onDrop?: (event: DragEvent) => void
  /** The participants, as list items. */
  children: ReactNode
  /** Below the list, outside its scrolling. */
  footer?: ReactNode
}

export function DropZone({
  listId,
  title,
  count,
  description,
  onDrop,
  children,
  footer,
}: DropZoneProps) {
  const [isOver, setIsOver] = useState(false)
  // The outline marks where a dragged participant lands; the card keeps its own look.
  return (
    <div
      role="region"
      data-drop-zone
      aria-label={`${title} (${count})`}
      className={cn(
        "rounded-lg border border-dashed bg-card px-3",
        isOver && "outline-2 outline-offset-2 outline-success",
      )}
      onDragOver={
        onDrop
          ? (event) => {
              if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
              event.preventDefault()
              event.dataTransfer.dropEffect = "move"
              setIsOver(true)
            }
          : undefined
      }
      onDragLeave={(event) => setIsOver(isStillOver(event))}
      onDrop={
        onDrop
          ? (event) => {
              setIsOver(false)
              onDrop(event)
            }
          : undefined
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 py-1">
        <h3 className="font-medium">
          {count === 0 ? "Všichni mají pokoj" : `${title} (${count})`}
        </h3>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {count > 0 ? (
        <div
          data-drop-zone-list
          className="pb-2"
        >
          <ul id={listId}>{children}</ul>
        </div>
      ) : null}
      {footer ? <div className="pb-2">{footer}</div> : null}
    </div>
  )
}
