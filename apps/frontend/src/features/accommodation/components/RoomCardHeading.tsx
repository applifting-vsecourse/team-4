import type { ReactNode } from "react"

/** Shared title and occupancy row for saved room cards and read-only proposals. */
export function RoomCardHeading({
  label,
  occupied,
  capacity,
  leading,
  children,
}: {
  label: string
  occupied: number
  capacity: number
  leading?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {leading}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <span
          data-room-title
          className="min-w-0 flex-1 leading-5 font-semibold break-words"
        >
          {label}
        </span>
        {children}
      </span>
      <span
        data-room-occupancy
        className="shrink-0 font-mono text-sm whitespace-nowrap text-muted-foreground tabular-nums"
      >
        {occupied} / {capacity}
      </span>
    </div>
  )
}
