import { useState } from "react"

import { ProgrammeDaySection } from "@/features/programme/components/ProgrammeDaySection/ProgrammeDaySection"
import { type ProgrammeDay } from "@/features/programme/lib/programmeDays"

// Participant programme of one term, split by days and sorted chronologically.
// Days with items start open and can be collapsed.
export function ProgrammeList({
  days,
  initialOpenDayId,
}: {
  days: ProgrammeDay[]
  /** Optional participant-only initial state; organizers keep their calendar defaults. */
  initialOpenDayId?: string
}) {
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({})

  return (
    <ul className="space-y-2">
      {days.map((day) => (
        <ProgrammeDaySection
          key={day.id}
          day={day}
          isOpen={
            openOverrides[day.id] ??
            (initialOpenDayId ? day.id === initialOpenDayId : day.items.length > 0)
          }
          onOpenChange={(isOpen) =>
            setOpenOverrides((current) => ({ ...current, [day.id]: isOpen }))
          }
        />
      ))}
    </ul>
  )
}
