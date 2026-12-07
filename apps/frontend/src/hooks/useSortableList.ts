import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react"

/** What the screen reader hears; each feature words it for its own items. */
export type SortableListMessages<T> = {
  /** After a drop, an arrow move or a confirmed keyboard move. */
  position: (item: T, index: number, total: number) => string
  /** When a keyboard move starts: where the item is and which keys move it. */
  started: (item: T, index: number, total: number) => string
  /** When Escape puts the list back as it was before the keyboard move. */
  cancelled: (item: T) => string
}

type SortableListOptions<T> = {
  items: T[]
  onChange: (items: T[]) => void
  getId: (item: T) => string
  /** The DOM id of an item's handle: focus stays on it while the item moves. */
  handleId: (id: string) => string
  messages: SortableListMessages<T>
}

/** The list with one item moved, or the same list when the move goes nowhere. */
export const moveItem = <T>(items: T[], from: number, to: number): T[] => {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) {
    return items
  }
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

/**
 * Reordering of a list by a handle on each item: dragged with the mouse, or
 * moved with the keyboard (Space picks the item up and puts it down, arrows
 * move it, Escape puts it back). The list itself stays with the caller, so
 * removing, adding and saving remain the feature's own.
 */
export function useSortableList<T>({
  items,
  onChange,
  getId,
  handleId,
  messages,
}: SortableListOptions<T>) {
  const [draggedId, setDraggedId] = useState<string | null>(null)
  /** The gap the drop lands in: 0 above the first item, items.length below the last. */
  const [gap, setGap] = useState<number | null>(null)
  const [keyboardId, setKeyboardId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState("")
  const beforeKeyboardMove = useRef<T[] | null>(null)

  // React re-creates the moved item's handle; focus follows it.
  useEffect(() => {
    if (keyboardId) document.getElementById(handleId(keyboardId))?.focus()
  }, [handleId, items, keyboardId])

  const indexOf = (id: string, list = items) => list.findIndex((item) => getId(item) === id)

  const announcePosition = (id: string, list: T[]) => {
    const index = indexOf(id, list)
    if (index >= 0) setAnnouncement(messages.position(list[index]!, index, list.length))
  }

  const moveTo = (id: string, to: number) => {
    const next = moveItem(items, indexOf(id), Math.max(0, Math.min(to, items.length - 1)))
    if (next !== items) onChange(next)
    announcePosition(id, next)
  }

  const endDrag = () => {
    setDraggedId(null)
    setGap(null)
  }

  const startKeyboardMove = (id: string) => {
    const index = indexOf(id)
    beforeKeyboardMove.current = items
    setKeyboardId(id)
    setAnnouncement(messages.started(items[index]!, index, items.length))
  }

  const finishKeyboardMove = (id: string) => {
    announcePosition(id, items)
    beforeKeyboardMove.current = null
    setKeyboardId(null)
  }

  const cancelKeyboardMove = (id: string) => {
    const item = items[indexOf(id)]
    onChange(beforeKeyboardMove.current ?? items)
    if (item !== undefined) setAnnouncement(messages.cancelled(item))
    beforeKeyboardMove.current = null
    setKeyboardId(null)
  }

  const onHandleKeyDown = (id: string, event: KeyboardEvent) => {
    const isMoving = keyboardId === id
    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault()
      if (isMoving) finishKeyboardMove(id)
      else if (!keyboardId) startKeyboardMove(id)
    } else if (isMoving && event.key === "Escape") {
      event.preventDefault()
      cancelKeyboardMove(id)
    } else if (isMoving && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault()
      moveTo(id, indexOf(id) + (event.key === "ArrowUp" ? -1 : 1))
    }
  }

  return {
    /** For a polite live region the caller renders once next to the list. */
    announcement,
    /** Spread on the drag handle of the item. */
    handleProps: (id: string) => ({
      id: handleId(id),
      "aria-pressed": keyboardId === id,
      draggable: true,
      onDragStart: (event: DragEvent) => {
        event.dataTransfer.effectAllowed = "move"
        event.dataTransfer.setData("text/plain", id)
        setDraggedId(id)
      },
      onDragEnd: endDrag,
      onKeyDown: (event: KeyboardEvent) => onHandleKeyDown(id, event),
    }),
    /** Spread on the list item: it takes the drop over its upper or lower half. */
    itemProps: (index: number) => ({
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!draggedId) return
        event.preventDefault()
        const rect = event.currentTarget.getBoundingClientRect()
        setGap(index + (event.clientY >= rect.top + rect.height / 2 ? 1 : 0))
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault()
        if (draggedId) {
          const target = gap ?? index
          // Taking the item out shifts the gaps below it up by one.
          moveTo(draggedId, target > indexOf(draggedId) ? target - 1 : target)
        }
        endDrag()
      },
    }),
    /** How the item looks during a drag: faded, or marking where the drop lands. */
    itemState: (id: string, index: number) => ({
      isDragged: draggedId === id,
      isInsertedBefore: gap === index,
      isInsertedAfter: gap === items.length && index === items.length - 1,
    }),
  }
}
