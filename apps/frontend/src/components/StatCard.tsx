import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type StatCardAction = {
  label: string
  onClick: () => void
}

type StatCardProps = {
  label: string
  value: ReactNode
  detail?: ReactNode
  action?: StatCardAction
  isZero?: boolean
}

/** A single, non-interactive metric card with an optional detail and action. */
export function StatCard({ label, value, detail, action, isZero = false }: StatCardProps) {
  return (
    <Card
      role="article"
      aria-label={label}
      padding="metric"
      className="row-span-2 grid min-w-0 grid-rows-subgrid"
    >
      <dl className="row-span-2 grid min-w-0 grid-rows-subgrid">
        <dt className="min-w-0 text-sm break-words text-muted-foreground">{label}</dt>
        <dd className="min-w-0 break-words">
          <div className="@container/stat-card-content min-w-0">
            <div className="flex min-w-0 flex-col gap-y-1 @xs/stat-card-content:flex-row @xs/stat-card-content:items-baseline @xs/stat-card-content:gap-x-2">
              <span
                className={cn(
                  "min-w-0 font-mono text-lg font-semibold break-words tabular-nums",
                  isZero && "text-muted-foreground",
                )}
              >
                {value}
              </span>
              {detail || action ? (
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 @xs/stat-card-content:flex-1 @xs/stat-card-content:flex-nowrap">
                  {detail ? (
                    <span className="min-w-0 text-xs break-words text-muted-foreground">
                      {detail}
                    </span>
                  ) : null}
                  {action ? (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="ml-auto h-auto min-h-8 max-w-full text-left break-words whitespace-normal"
                      onClick={action.onClick}
                    >
                      {action.label}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </dd>
      </dl>
    </Card>
  )
}
