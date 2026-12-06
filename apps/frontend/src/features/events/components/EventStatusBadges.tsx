import { Badge } from "@/components/ui/badge"

import type { EventStatus } from "@/features/events/api/eventSchemas"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"

/** Registration and catalog states share a quiet treatment and wrap as separate labels. */
export function EventStatusBadges({
  status,
  isPublished,
}: {
  status: EventStatus
  isPublished: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <EventStatusBadge status={status} />
      <Badge variant="secondary">{isPublished ? "V katalogu" : "Mimo katalog"}</Badge>
    </div>
  )
}
