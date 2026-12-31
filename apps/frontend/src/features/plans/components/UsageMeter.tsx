import type { ReactNode } from "react"

import { Progress } from "@/components/ui/progress"

import { ofLimit, usedShare } from "@/features/plans/lib/usage"

type UsageMeterProps = {
  /** What is counted, e.g. "Vytvořené akce". */
  label: string
  used: number
  limit: number
  /** How it is counted, or what a reached limit means. */
  children?: ReactNode
}

/** How much of one Free limit is used: the count, a bar and a note. */
export function UsageMeter({ label, used, limit, children }: UsageMeterProps) {
  return (
    <div className="space-y-1.5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{label}</span>
        <span className="font-mono tabular-nums">{ofLimit(used, limit)}</span>
      </p>
      {/* The count above says the same; the bar only shows it at a glance. */}
      <Progress
        value={usedShare(used, limit)}
        aria-hidden
      />
      {children ? <p className="text-sm text-muted-foreground">{children}</p> : null}
    </div>
  )
}
