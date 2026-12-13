import type { DragEvent } from "react"

/** The data type a dragged participant carries: their id. */
export const DRAG_TYPE = "text/plain"

/** Moving onto a participant inside the zone leaves the zone's own box, not the zone. */
export const isStillOver = (event: DragEvent) =>
  event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
