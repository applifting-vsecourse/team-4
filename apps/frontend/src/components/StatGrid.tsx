import type { ReactNode } from "react"

type StatGridProps = {
  children: ReactNode
  maxColumns: 3 | 4
}

/** Chooses columns by available width and aligns the label/value tracks in each row. */
export function StatGrid({ children, maxColumns }: StatGridProps) {
  const maximumColumnsClass =
    maxColumns === 3 ? "@3xl/stat-grid:grid-cols-3" : "@3xl/stat-grid:grid-cols-4"

  return (
    <div className="@container/stat-grid min-w-0">
      <div
        className={`grid min-w-0 grid-flow-row grid-cols-1 gap-3 @md/stat-grid:grid-cols-2 ${maximumColumnsClass}`}
      >
        {children}
      </div>
    </div>
  )
}
