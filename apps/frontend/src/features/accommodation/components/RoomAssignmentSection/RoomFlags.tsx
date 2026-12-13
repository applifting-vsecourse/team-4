import { Badge } from "@/components/ui/badge"

import type { BoardRoom } from "@/features/accommodation/lib/placements"

/**
 * A rule the room breaks now, also one that appeared after placing (a changed
 * answer or determination). A mixed room the organizer confirmed reads as an
 * exception; one that turned mixed on its own as a warning.
 */
export function RoomFlags({ room }: { room: BoardRoom }) {
  const isMixed = room.warnings.includes("mixed")
  const hasExtraBed = room.warnings.includes("extra_bed")
  if (!isMixed && !hasExtraBed) return null
  return (
    <span className="flex flex-wrap items-center justify-start gap-1">
      {isMixed ? (
        room.confirmedWarnings.includes("mixed") ? (
          <Badge variant="secondary">Smíšený, výjimka</Badge>
        ) : (
          <Badge variant="warning">Smíšený pokoj</Badge>
        )
      ) : null}
      {hasExtraBed ? <Badge variant="secondary">Přistýlka</Badge> : null}
    </span>
  )
}
