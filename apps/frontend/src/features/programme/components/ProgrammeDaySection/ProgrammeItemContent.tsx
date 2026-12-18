import { type ReactNode } from "react"
import { IconClock, IconMapPin } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

export type ProgrammeItem = {
  id: string
  /** Start and end in Europe/Prague, e.g. "18:00 – 19:30". */
  time: string
  title: string
  place?: string
  description?: string
}

// Shared by organizer and participant views; only the organizer supplies an
// action. Missing place and description stay omitted in both views.
export function ProgrammeItemContent({
  item,
  action,
  isStacked = false,
}: {
  item: ProgrammeItem
  action?: ReactNode
  /** Time and place above the title, for a narrow day card; the default puts them beside it. */
  isStacked?: boolean
}) {
  const when = (
    <div className={cn("block min-w-0 space-y-1", !isStacked && "sm:w-44 sm:shrink-0")}>
      <p className="flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums">
        <IconClock
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
        <time>{item.time}</time>
      </p>
      {item.place ? (
        <p className="flex min-w-0 items-start gap-1.5 text-sm text-muted-foreground">
          <IconMapPin
            aria-hidden
            className="mt-0.5 size-4 shrink-0"
          />
          <span className="min-w-0 wrap-break-word">{item.place}</span>
        </p>
      ) : null}
    </div>
  )
  const what = (
    <div className="min-w-0 flex-1 space-y-1">
      <p className="font-medium wrap-break-word">{item.title}</p>
      {item.description ? <p className="text-sm wrap-break-word">{item.description}</p> : null}
    </div>
  )
  const trailing = action ? (
    <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">{action}</div>
  ) : null

  if (isStacked) {
    return (
      <div className="flex min-w-0 flex-1 flex-col items-stretch gap-2 font-normal">
        <div className="flex min-w-0 items-start justify-between gap-3">
          {when}
          {trailing}
        </div>
        {what}
      </div>
    )
  }
  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2 font-normal sm:flex-row sm:gap-4">
      {when}
      {what}
      {trailing}
    </div>
  )
}
