import { type ReactNode } from "react"

export function OverviewMetric({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-h2">{value}</span>
      <span className="text-sm font-semibold">{label}</span>
    </div>
  )
}
